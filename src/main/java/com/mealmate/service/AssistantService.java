package com.mealmate.service;

import com.mealmate.model.MealPlan;
import com.mealmate.model.Recipe;
import com.mealmate.model.ShoppingItem;
import com.mealmate.model.User;
import com.mealmate.repo.FavoriteRepository;
import com.mealmate.repo.MealPlanRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * MealMate Assistant - the "AI agent" that helps a customer.
 *
 * It works as a small agent loop:
 *   1. understand the message  (intent detection with keyword rules)
 *   2. pick a tool             (recipe search, pantry matcher, nutrition, meal plan,
 *                               shopping list, favourites)
 *   3. answer in plain language and return recipe cards + follow-up suggestions
 *
 * Everything runs on the project's own data - no external API key is needed.
 */
@Service
public class AssistantService {

    private static final List<String> STOPWORDS = List.of(
            "i", "have", "has", "what", "can", "could", "cook", "cooking", "with", "some", "a", "an", "the",
            "in", "my", "fridge", "kitchen", "using", "use", "make", "dish", "dishes", "recipe", "recipes",
            "find", "show", "me", "for", "and", "or", "of", "to", "is", "are", "any", "something", "please",
            "you", "do", "does", "how", "many", "much", "need", "buy", "want", "eat", "eating", "today",
            "tonight", "this", "week", "on", "at", "give", "suggest", "suggestion", "suggestions", "good",
            "best", "quick", "fast", "easy", "under", "minutes", "minute", "mins", "min", "about", "tell");

    private static final Pattern MINUTES = Pattern.compile("(\\d+)\\s*(min|mins|minute|minutes)");

    private static final List<String> DEFAULT_SUGGESTIONS = List.of(
            "What can I cook with paneer?",
            "Quick breakfast under 20 minutes",
            "How many calories this week?"
    );

    private final RecipeService recipeService;
    private final SmartService smartService;
    private final ShoppingService shoppingService;
    private final DashboardService dashboardService;
    private final FavoriteRepository favorites;
    private final MealPlanRepository mealPlans;

    public AssistantService(RecipeService recipeService, SmartService smartService,
                            ShoppingService shoppingService, DashboardService dashboardService,
                            FavoriteRepository favorites, MealPlanRepository mealPlans) {
        this.recipeService = recipeService;
        this.smartService = smartService;
        this.shoppingService = shoppingService;
        this.dashboardService = dashboardService;
        this.favorites = favorites;
        this.mealPlans = mealPlans;
    }

    // =====================================================================
    //  main entry point
    // =====================================================================
    public Map<String, Object> answer(String rawMessage, User user) {
        String msg = rawMessage == null ? "" : rawMessage.trim().toLowerCase(Locale.ROOT);

        if (msg.isEmpty()) {
            return reply("Ask me anything about MealMate - recipes, meal plans, nutrition or your shopping list.",
                    "empty", List.of(), DEFAULT_SUGGESTIONS, List.of());
        }
        if (isGreeting(msg)) {
            return reply("Hi! I'm the MealMate assistant. Tell me what is in your kitchen, ask for a quick meal, "
                            + "or check your week's calories - I will look it up for you.",
                    "greeting", List.of(), DEFAULT_SUGGESTIONS, List.of());
        }
        if (containsAny(msg, "help", "what can you do", "how do you work", "who are you", "what can i ask")) {
            return reply("I can help you with:\n"
                            + "- Cook from what you have: \"I have onion, tomato, rice\"\n"
                            + "- Find a recipe: \"paneer\", \"quick breakfast under 20 minutes\"\n"
                            + "- Your week: \"what's for dinner today?\", \"my meal plan\"\n"
                            + "- Nutrition: \"how many calories this week?\"\n"
                            + "- Shopping: \"what do I need to buy?\"\n"
                            + "- Favourites: \"my favourites\"",
                    "help", List.of(), DEFAULT_SUGGESTIONS, List.of());
        }

        if (containsAny(msg, "i have", "i've got", "what can i cook", "cook with", "using", "leftover", "in my fridge")) {
            return pantryAnswer(msg, user);
        }
        if (containsAny(msg, "calorie", "kcal", "protein", "nutrition", "carbs", "fat")) {
            return nutritionAnswer(msg, user);
        }
        if (containsAny(msg, "what's for", "whats for", "today's meal", "today meal", "my plan", "meal plan",
                "dinner tonight", "lunch today", "breakfast today", "what should i eat")) {
            return planAnswer(msg, user);
        }
        if (containsAny(msg, "shopping", "grocery", "groceries", "to buy", "need to buy", "what do i need")) {
            return shoppingAnswer(user);
        }
        if (containsAny(msg, "favorite", "favourite", "favorites", "favourites", "saved recipe")) {
            return favoritesAnswer(user);
        }
        if (containsAny(msg, "how do i", "how to", "where do i", "where can i")) {
            return faqAnswer(msg);
        }
        return recipeAnswer(msg, user);
    }

    // =====================================================================
    //  tools
    // =====================================================================
    private Map<String, Object> pantryAnswer(String msg, User user) {
        List<String> pantry = extractIngredients(msg);
        if (pantry.isEmpty()) {
            return reply("Tell me the ingredients you have, for example: \"I have onion, tomato, rice\".",
                    "pantry", List.of(), List.of("I have onion, tomato, rice", "I have paneer, cream, tomato"),
                    List.of(link("Browse all recipes", "/recipes")));
        }

        Map<String, Object> match = smartService.pantryMatch(pantry);
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> found = (List<Map<String, Object>>) match.get("recipes");

        if (found.isEmpty()) {
            return reply("I could not find a recipe with " + String.join(", ", pantry)
                            + ". Try common ingredients like onion, tomato, rice, paneer or eggs.",
                    "pantry", List.of(), List.of("I have onion, tomato, rice"), List.of(link("Browse recipes", "/recipes")));
        }

        List<Map<String, Object>> cards = found.stream().limit(3).map(this::card).collect(Collectors.toList());
        String best = String.valueOf(found.get(0).get("title"));
        int percent = (int) found.get(0).get("match_percent");

        String text = "You have " + String.join(", ", pantry) + ". I found " + found.size()
                + " recipe(s) you can cook - best match: " + best + " (" + percent + "% of its ingredients).";
        if (percent < 100) {
            text += " Open the recipe to see what is missing - the Smart Kitchen page can add the missing items to your shopping list.";
        }

        return reply(text, "pantry", cards,
                List.of("Quick dinner under 30 minutes", "What can I cook with paneer?", "My shopping list"),
                List.of(link("Open Smart Kitchen", "/smart")));
    }

    private Map<String, Object> recipeAnswer(String msg, User user) {
        List<String> words = keywords(msg);
        String category = detectCategory(msg);
        String diet = detectDiet(msg);
        Integer maxTime = detectMinutes(msg);

        if (words.isEmpty() && category == null && diet == null && maxTime == null) {
            return reply("I did not catch that. Try: \"paneer\", \"quick breakfast under 20 minutes\" "
                            + "or \"I have onion, tomato\".",
                    "unknown", List.of(), DEFAULT_SUGGESTIONS, List.of(link("Browse all recipes", "/recipes")));
        }

        String q = String.join(" ", words);
        Map<String, Object> result = recipeService.search(
                q.isEmpty() ? null : q, diet, category, null, null, null, maxTime,
                "rating", 1, 3, user == null ? null : user.getId());

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> recipes = (List<Map<String, Object>>) result.get("recipes");
        int total = (int) result.get("total");

        if (total == 0) {
            return reply("I could not find a recipe for \"" + msg + "\". Try a simpler word like paneer, dosa or salad.",
                    "recipe_search", List.of(), DEFAULT_SUGGESTIONS, List.of(link("Browse all recipes", "/recipes")));
        }

        StringBuilder text = new StringBuilder("I found " + total + " recipe(s)");
        if (category != null) text.append(" for ").append(category.toLowerCase());
        if (diet != null) text.append(" (").append(diet.toLowerCase()).append(")");
        if (maxTime != null) text.append(" in under ").append(maxTime).append(" minutes");
        if (!q.isEmpty()) text.append(" matching \"").append(q).append("\"");
        text.append(". Top pick: ").append(recipes.get(0).get("title")).append(".");

        List<String> suggestions = new ArrayList<>(List.of("Quick breakfast under 20 minutes", "What can I cook with paneer?"));
        if (recipes.size() > 1) {
            suggestions.add("Show more like " + recipes.get(0).get("title"));
        }

        return reply(text.toString(), "recipe_search", recipes, suggestions, List.of(link("See all results", "/recipes?q=" + urlEncode(q))));
    }

    private Map<String, Object> nutritionAnswer(String msg, User user) {
        if (user == null) {
            return loginRequired("nutrition");
        }

        Map<String, Object> week = smartService.nutritionWeek(user.getId(), null);
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> days = (List<Map<String, Object>>) week.get("days");
        @SuppressWarnings("unchecked")
        Map<String, Object> average = (Map<String, Object>) week.get("average");

        Map<String, Object> day = pickDay(msg, days);
        if (day == null) {
            day = days.stream().filter(d -> Boolean.TRUE.equals(d.get("is_today"))).findFirst().orElse(days.get(0));
        }

        String text = "On " + day.get("day_name") + " (" + day.get("short_date") + ") your plan has "
                + day.get("meals") + " meal(s) and about " + day.get("calories") + " kcal, "
                + day.get("protein") + " g protein, " + day.get("carbs") + " g carbs and "
                + day.get("fat") + " g fat.\n"
                + "This week you average " + average.get("calories") + " kcal per day.";

        if (((Number) day.get("calories")).intValue() == 0) {
            text = "You have not planned any meal for " + day.get("day_name")
                    + " yet. Open the planner and press \"Auto-plan week\" to fill it in one click.";
        }

        return reply(text, "nutrition", List.of(),
                List.of("What's for dinner today?", "Auto-plan my week", "My shopping list"),
                List.of(link("Open dashboard", "/dashboard"), link("Open planner", "/meal-planner")));
    }

    private Map<String, Object> planAnswer(String msg, User user) {
        if (user == null) {
            return loginRequired("plan");
        }

        LocalDate today = LocalDate.now();
        List<MealPlan> todays = mealPlans.findByUserIdOrderByMealDateAscMealTypeAsc(user.getId()).stream()
                .filter(p -> p.getMealDate().equals(today))
                .collect(Collectors.toList());

        String wanted = detectCategory(msg);
        if (wanted != null) {
            todays = todays.stream().filter(p -> p.getMealType().equals(wanted)).collect(Collectors.toList());
        }

        if (todays.isEmpty()) {
            return reply("Nothing is planned for " + (wanted == null ? "today" : wanted.toLowerCase())
                            + " yet. Open the planner and add a recipe - or let me auto-plan the week for you.",
                    "plan", List.of(), List.of("Auto-plan my week", "Quick breakfast under 20 minutes"),
                    List.of(link("Open meal planner", "/meal-planner")));
        }

        StringBuilder text = new StringBuilder("Here is your plan for today:\n");
        List<Map<String, Object>> cards = new ArrayList<>();
        for (MealPlan p : todays) {
            text.append("- ").append(p.getMealType()).append(": ").append(p.getRecipe().getTitle()).append("\n");
            if (cards.size() < 3) {
                cards.add(card(Mapper.recipe(p.getRecipe(), false, null)));
            }
        }

        return reply(text.toString().trim(), "plan", cards,
                List.of("How many calories this week?", "My shopping list", "What can I cook with paneer?"),
                List.of(link("Open meal planner", "/meal-planner")));
    }

    private Map<String, Object> shoppingAnswer(User user) {
        if (user == null) {
            return loginRequired("shopping");
        }

        List<ShoppingItem> items = shoppingService.listFor(user.getId());
        if (items.isEmpty()) {
            return reply("Your shopping list is empty. Plan some meals, then press \"Generate from meal plan\" "
                            + "on the Shopping List page and I will list everything here.",
                    "shopping", List.of(), List.of("What's for dinner today?", "My meal plan"),
                    List.of(link("Open shopping list", "/shopping-list")));
        }

        List<String> remaining = items.stream()
                .filter(i -> !Boolean.TRUE.equals(i.getIsPurchased()))
                .map(i -> i.getIngredientName() + (i.getQuantity() == null || i.getQuantity().isBlank() ? "" : " (" + i.getQuantity() + ")"))
                .collect(Collectors.toList());
        long purchased = items.size() - remaining.size();

        if (remaining.isEmpty()) {
            return reply("You have bought everything on your list (" + purchased + " item(s)). Nice work!",
                    "shopping", List.of(), List.of("Auto-plan my week"), List.of(link("Open shopping list", "/shopping-list")));
        }

        String text = "You still need " + remaining.size() + " item(s): "
                + String.join(", ", remaining.subList(0, Math.min(8, remaining.size())))
                + (remaining.size() > 8 ? ", and " + (remaining.size() - 8) + " more" : "")
                + ". (" + purchased + " already purchased.)";

        return reply(text, "shopping", List.of(), List.of("My meal plan", "What's for dinner today?"),
                List.of(link("Open shopping list", "/shopping-list")));
    }

    private Map<String, Object> favoritesAnswer(User user) {
        if (user == null) {
            return loginRequired("favorites");
        }

        List<com.mealmate.model.Favorite> list = favorites.findByUserIdOrderByCreatedAtDesc(user.getId());
        if (list.isEmpty()) {
            return reply("You have no favourites yet. Tap the heart on any recipe card and I will find it here.",
                    "favorites", List.of(), List.of("Quick breakfast under 20 minutes"),
                    List.of(link("Browse recipes", "/recipes")));
        }

        List<Map<String, Object>> cards = list.stream().limit(3)
                .map(f -> card(Mapper.recipe(f.getRecipe(), false, true)))
                .collect(Collectors.toList());

        return reply("You have saved " + list.size() + " favourite recipe(s): "
                        + list.stream().limit(5).map(f -> f.getRecipe().getTitle()).collect(Collectors.joining(", ")) + ".",
                "favorites", cards, List.of("What can I cook with paneer?", "My meal plan"),
                List.of(link("Open favorites", "/favorites")));
    }

    private Map<String, Object> faqAnswer(String msg) {
        if (containsAny(msg, "favorite", "favourite")) {
            return reply("To save a recipe: open it (or a card) and press the heart icon. Saved recipes appear on the "
                            + "Favorites page and stay there after you log in again.",
                    "faq", List.of(), DEFAULT_SUGGESTIONS, List.of(link("Open recipes", "/recipes")));
        }
        if (containsAny(msg, "meal plan", "planner", "plan a meal", "plan my")) {
            return reply("Open the Meal Planner, press \"Add meal\" on any day and slot (breakfast, lunch, dinner or snacks), "
                            + "search for a recipe and pick it. Or press \"Auto-plan week\" and I will fill all 28 slots for you.",
                    "faq", List.of(), DEFAULT_SUGGESTIONS, List.of(link("Open meal planner", "/meal-planner")));
        }
        if (containsAny(msg, "shopping", "grocery")) {
            return reply("Open the Shopping List and press \"Generate from meal plan\". Same ingredients with the same unit "
                            + "are added together; tick items as you buy them.",
                    "faq", List.of(), DEFAULT_SUGGESTIONS, List.of(link("Open shopping list", "/shopping-list")));
        }
        if (containsAny(msg, "account", "register", "sign up", "login", "log in")) {
            return reply("Press \"Sign up free\" at the top right to create an account, then log in. Your favourites, meal "
                            + "plans and shopping list are stored per user.",
                    "faq", List.of(), DEFAULT_SUGGESTIONS, List.of(link("Create an account", "/register")));
        }
        return reply("Here is how MealMate works: discover recipes (Recipes page), save favourites (heart icon), plan your "
                        + "week (Meal Planner) and generate your grocery list (Shopping List). Ask me anything about them!",
                "faq", List.of(), DEFAULT_SUGGESTIONS, List.of());
    }

    // =====================================================================
    //  small helpers
    // =====================================================================
    private Map<String, Object> loginRequired(String intent) {
        return reply("Please log in first (button at the top right) - then I can look at your "
                        + (intent.equals("shopping") ? "shopping list" : intent.equals("favorites") ? "favourites" : "meal plan")
                        + " for you.",
                intent, List.of(), DEFAULT_SUGGESTIONS, List.of(link("Log in", "/login")));
    }

    private Map<String, Object> reply(String text, String intent, List<Map<String, Object>> recipes,
                                      List<String> suggestions, List<Map<String, String>> links) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("reply", text);
        out.put("intent", intent);
        out.put("recipes", recipes == null ? List.of() : recipes);
        out.put("suggestions", suggestions == null ? List.of() : suggestions);
        out.put("links", links == null ? List.of() : links);
        return out;
    }

    private static Map<String, String> link(String label, String href) {
        Map<String, String> m = new LinkedHashMap<>();
        m.put("label", label);
        m.put("href", href);
        return m;
    }

    /** A small recipe card for the chat bubble. */
    private Map<String, Object> card(Map<String, Object> recipe) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", recipe.get("id"));
        m.put("title", recipe.get("title"));
        m.put("image_url", recipe.get("image_url"));
        m.put("cuisine", recipe.get("cuisine"));
        m.put("category", recipe.get("category"));
        m.put("total_time", recipe.get("total_time"));
        if (recipe.containsKey("match_percent")) {
            m.put("match_percent", recipe.get("match_percent"));
        }
        return m;
    }

    private static boolean isGreeting(String msg) {
        return containsAny(msg, "hello", "hi ", "hey", "namaste", "good morning", "good evening") || msg.equals("hi") || msg.equals("hey");
    }

    private static boolean containsAny(String text, String... words) {
        for (String w : words) {
            if (text.contains(w)) {
                return true;
            }
        }
        return false;
    }

    /** Words of the message that are not stop-words (used as the recipe search text). */
    private static List<String> keywords(String msg) {
        List<String> words = new ArrayList<>();
        for (String word : msg.split("[^a-z0-9]+")) {
            if (word.length() >= 3 && !STOPWORDS.contains(word) && !words.contains(word)) {
                words.add(word);
            }
        }
        return words;
    }

    private static String detectCategory(String msg) {
        if (msg.contains("breakfast")) return "Breakfast";
        if (msg.contains("lunch")) return "Lunch";
        if (msg.contains("dinner")) return "Dinner";
        if (msg.contains("snack")) return "Snacks";
        return null;
    }

    private static String detectDiet(String msg) {
        if (msg.contains("non-veg") || msg.contains("non veg") || msg.contains("chicken") || msg.contains("meat")) {
            return "Non-Vegetarian";
        }
        if (msg.contains("vegetarian") || msg.contains(" veg ") || msg.equals("veg") || msg.endsWith(" veg")) {
            return "Vegetarian";
        }
        return null;
    }

    private static Integer detectMinutes(String msg) {
        Matcher m = MINUTES.matcher(msg);
        return m.find() ? Integer.parseInt(m.group(1)) : null;
    }

    /** Pulls the ingredient list out of "I have onion, tomato and some rice". */
    static List<String> extractIngredients(String msg) {
        String rest = msg;
        for (String trigger : List.of("i have", "i've got", "what can i cook with", "what can i cook", "cook with",
                "using", "leftover", "in my fridge", "in my kitchen")) {
            int index = rest.indexOf(trigger);
            if (index >= 0) {
                rest = rest.substring(index + trigger.length());
                break;
            }
        }

        List<String> out = new ArrayList<>();
        for (String part : rest.split("[,;\\n]|\\band\\b|\\bwith\\b")) {
            String cleaned = part.replaceAll("[^a-zA-Z ]", " ").trim().toLowerCase(Locale.ROOT);
            String[] words = cleaned.split("\\s+");
            List<String> kept = new ArrayList<>();
            for (String w : words) {
                if (!w.isBlank() && !STOPWORDS.contains(w)) {
                    kept.add(w);
                }
            }
            String name = String.join(" ", kept).trim();
            if (!name.isEmpty() && name.length() <= 30 && !out.contains(name)) {
                out.add(name);
            }
        }
        return out;
    }

    private static Map<String, Object> pickDay(String msg, List<Map<String, Object>> days) {
        String[] names = {"monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"};
        for (String name : names) {
            if (msg.contains(name)) {
                for (Map<String, Object> day : days) {
                    if (String.valueOf(day.get("day_name")).toLowerCase(Locale.ROOT).equals(name)) {
                        return day;
                    }
                }
            }
        }
        if (msg.contains("tomorrow")) {
            LocalDate tomorrow = LocalDate.now().plusDays(1);
            return days.stream().filter(d -> d.get("date").equals(tomorrow.toString())).findFirst().orElse(null);
        }
        return null;
    }

    private static String urlEncode(String text) {
        return text.replace(" ", "+");
    }
}
