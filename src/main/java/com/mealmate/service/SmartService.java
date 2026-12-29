package com.mealmate.service;

import com.mealmate.model.MealPlan;
import com.mealmate.model.Recipe;
import com.mealmate.model.User;
import com.mealmate.repo.MealPlanRepository;
import com.mealmate.repo.RecipeRepository;
import com.mealmate.web.ApiException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * "Smart Kitchen" features - plain algorithms on the project's own data:
 *  - similar recipes (Jaccard similarity on ingredients)
 *  - pantry matcher ("cook from what you have")
 *  - auto meal planner (scoring algorithm)
 *  - weekly nutrition summary
 */
@Service
public class SmartService {

    private static final List<String> NUTRIENTS = List.of("calories", "protein", "carbs", "fat");
    private static final Pattern NUMBER = Pattern.compile("-?\\d+(\\.\\d+)?");
    private static final DateTimeFormatter SHORT = DateTimeFormatter.ofPattern("dd MMM", Locale.ENGLISH);

    private final RecipeRepository recipes;
    private final MealPlanRepository plans;

    public SmartService(RecipeRepository recipes, MealPlanRepository plans) {
        this.recipes = recipes;
        this.plans = plans;
    }

    // ------------------------------------------------------------------ helpers
    static String norm(String text) {
        return text == null ? "" : text.toLowerCase().replaceAll("\\s+", " ").trim();
    }

    static double number(Object text) {
        Matcher m = NUMBER.matcher(String.valueOf(text == null ? "" : text));
        return m.find() ? Double.parseDouble(m.group()) : 0.0;
    }

    private static Set<String> ingredientNames(Recipe recipe) {
        return Json.list(recipe.getIngredients()).stream()
                .map(i -> norm(String.valueOf(i.getOrDefault("name", ""))))
                .filter(s -> !s.isEmpty())
                .collect(Collectors.toSet());
    }

    /** Nutrition of one recipe as numbers (per serving). */
    public static Map<String, Double> nutritionOf(Recipe recipe) {
        Map<String, Object> raw = Json.map(recipe.getNutritionalInformation());
        Map<String, Double> out = new LinkedHashMap<>();
        for (String key : NUTRIENTS) {
            out.put(key, number(raw.get(key)));
        }
        return out;
    }

    // ------------------------------------------------------------------ 1. similar recipes
    public List<Map<String, Object>> similar(Recipe recipe) {
        Set<String> base = ingredientNames(recipe);

        record Scored(double score, int shared, Recipe recipe) {
        }

        List<Scored> scored = new ArrayList<>();
        for (Recipe other : recipes.findAll()) {
            if (other.getId().equals(recipe.getId())) {
                continue;
            }
            Set<String> otherSet = ingredientNames(other);

            Set<String> shared = new HashSet<>(base);
            shared.retainAll(otherSet);
            if (shared.isEmpty() && !other.getCuisine().equals(recipe.getCuisine())) {
                continue;
            }

            Set<String> union = new HashSet<>(base);
            union.addAll(otherSet);

            double score = union.isEmpty() ? 0 : (double) shared.size() / union.size();
            if (other.getCuisine().equals(recipe.getCuisine())) {
                score += 0.35;
            }
            if (other.getCategory().equals(recipe.getCategory())) {
                score += 0.10;
            }
            scored.add(new Scored(score, shared.size(), other));
        }

        scored.sort(Comparator
                .comparingDouble(Scored::score).reversed()
                .thenComparing(s -> -(s.recipe().getRating() == null ? 0 : s.recipe().getRating())));

        List<Map<String, Object>> out = new ArrayList<>();
        for (Scored s : scored.subList(0, Math.min(4, scored.size()))) {
            Map<String, Object> m = Mapper.recipe(s.recipe(), false, null);
            m.put("shared_ingredients", s.shared());
            out.add(m);
        }
        return out;
    }

    // ------------------------------------------------------------------ 2. pantry matcher
    public Map<String, Object> pantryMatch(List<String> rawIngredients) {
        List<String> pantry = rawIngredients == null ? List.of() : rawIngredients.stream()
                .map(SmartService::norm)
                .filter(s -> !s.isEmpty())
                .distinct()
                .collect(Collectors.toList());

        if (pantry.isEmpty()) {
            throw new ApiException(400, "Please enter at least one ingredient you have.");
        }

        record Hit(int percent, double rating, Map<String, Object> data) {
        }

        List<Hit> hits = new ArrayList<>();
        for (Recipe recipe : recipes.findAll()) {
            List<Map<String, Object>> ingredients = Json.list(recipe.getIngredients());
            if (ingredients.isEmpty()) {
                continue;
            }

            List<String> matched = new ArrayList<>();
            List<Map<String, Object>> missing = new ArrayList<>();

            for (Map<String, Object> item : ingredients) {
                String name = String.valueOf(item.getOrDefault("name", ""));
                String n = norm(name);

                boolean have = pantry.stream().anyMatch(p -> n.contains(p) || p.contains(n));
                if (have) {
                    matched.add(name);
                } else {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("name", name);
                    m.put("amount", item.get("amount"));
                    m.put("unit", item.get("unit"));
                    missing.add(m);
                }
            }

            int percent = (int) Math.round(matched.size() * 100.0 / ingredients.size());
            if (percent == 0) {
                continue;
            }

            Map<String, Object> data = Mapper.recipe(recipe, false, null);
            data.put("match_percent", percent);
            data.put("matched", matched);
            data.put("missing", missing);

            hits.add(new Hit(percent, recipe.getRating() == null ? 0 : recipe.getRating(), data));
        }

        hits.sort(Comparator.comparingInt(Hit::percent).reversed().thenComparing(Comparator.comparingDouble(Hit::rating).reversed()));

        List<Map<String, Object>> out = hits.stream().limit(24).map(Hit::data).collect(Collectors.toList());

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("pantry", pantry);
        result.put("total", hits.size());
        result.put("recipes", out);
        return result;
    }

    // ------------------------------------------------------------------ 3. auto meal plan
    @Transactional
    public Map<String, Object> smartPlan(User user, LocalDate requestedStart, String diet, Integer maxTime,
                                         boolean replace, List<String> mealTypes) {

        LocalDate start = PlannerService.mondayOf(requestedStart);
        LocalDate end = start.plusDays(6);

        List<String> types = (mealTypes == null || mealTypes.isEmpty())
                ? PlannerService.MEAL_TYPES
                : mealTypes.stream().filter(PlannerService.MEAL_TYPES::contains).collect(Collectors.toList());
        if (types.isEmpty()) {
            throw new ApiException(400, "meal_types must contain Breakfast, Lunch, Dinner or Snacks.");
        }

        List<Recipe> candidates = recipes.findAll().stream()
                .filter(r -> diet == null || diet.isBlank() || diet.equals(r.getDiet()))
                .filter(r -> maxTime == null || r.getTotalTime() <= maxTime)
                .collect(Collectors.toList());
        if (candidates.isEmpty()) {
            throw new ApiException(400, "No recipes match those preferences. Try a wider time limit.");
        }

        List<MealPlan> existing = plans.findByUserIdAndMealDateBetween(user.getId(), start, end);
        Map<String, MealPlan> bySlot = new HashMap<>();
        for (MealPlan p : existing) {
            bySlot.put(p.getMealDate() + "|" + p.getMealType(), p);
        }

        Map<Long, Integer> useCount = new HashMap<>();
        int filled = 0;
        int kept = 0;

        for (int offset = 0; offset < 7; offset++) {
            LocalDate day = start.plusDays(offset);
            Set<String> dayCuisines = new HashSet<>();

            for (String mealType : types) {
                MealPlan slot = bySlot.get(day + "|" + mealType);

                if (slot != null && !replace) {
                    kept++;
                    useCount.merge(slot.getRecipe().getId(), 1, Integer::sum);
                    dayCuisines.add(slot.getRecipe().getCuisine());
                    continue;
                }

                Recipe best = null;
                double bestScore = Double.NEGATIVE_INFINITY;

                for (Recipe recipe : candidates) {
                    double score = recipe.getRating() == null ? 0 : recipe.getRating();

                    if (recipe.getCategory().equals(mealType)) {
                        score += 3;
                    } else if ((mealType.equals("Lunch") || mealType.equals("Dinner"))
                            && (recipe.getCategory().equals("Lunch") || recipe.getCategory().equals("Dinner"))) {
                        score += 1.5;
                    }

                    score -= 2.5 * useCount.getOrDefault(recipe.getId(), 0);
                    if (dayCuisines.contains(recipe.getCuisine())) {
                        score -= 0.5;
                    }

                    if (score > bestScore) {
                        best = recipe;
                        bestScore = score;
                    }
                }

                if (best == null) {
                    continue;
                }

                if (slot != null) {
                    slot.setRecipe(best);
                    plans.save(slot);
                } else {
                    plans.save(new MealPlan(user, best, day, mealType));
                }

                useCount.merge(best.getId(), 1, Integer::sum);
                dayCuisines.add(best.getCuisine());
                filled++;
            }
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("message", "Smart plan filled " + filled + " meal slot(s). " + kept + " existing meal(s) kept.");
        out.put("filled", filled);
        out.put("kept", kept);
        out.put("start", start.toString());
        return out;
    }

    // ------------------------------------------------------------------ 4. weekly nutrition
    public Map<String, Object> nutritionWeek(Long userId, LocalDate requestedStart) {
        LocalDate start = PlannerService.mondayOf(requestedStart);
        LocalDate end = start.plusDays(6);

        List<MealPlan> weekPlans = plans.findByUserIdAndMealDateBetween(userId, start, end);

        Map<String, Double> totals = new LinkedHashMap<>();
        NUTRIENTS.forEach(n -> totals.put(n, 0.0));

        LocalDate today = LocalDate.now();
        List<Map<String, Object>> days = new ArrayList<>();

        for (int offset = 0; offset < 7; offset++) {
            LocalDate date = start.plusDays(offset);
            List<MealPlan> dayPlans = weekPlans.stream().filter(p -> p.getMealDate().equals(date)).toList();

            Map<String, Double> sum = new LinkedHashMap<>();
            NUTRIENTS.forEach(n -> sum.put(n, 0.0));

            for (MealPlan plan : dayPlans) {
                if (plan.getRecipe() == null) {
                    continue;
                }
                nutritionOf(plan.getRecipe()).forEach((k, v) -> sum.merge(k, v, Double::sum));
            }

            NUTRIENTS.forEach(n -> totals.merge(n, sum.get(n), Double::sum));

            Map<String, Object> day = new LinkedHashMap<>();
            day.put("date", date.toString());
            day.put("day_name", PlannerService.dayName(date));
            day.put("short_date", date.format(SHORT));
            day.put("is_today", date.equals(today));
            day.put("meals", dayPlans.size());
            day.put("calories", Math.round(sum.get("calories")));
            day.put("protein", Mapper.round1(sum.get("protein")));
            day.put("carbs", Mapper.round1(sum.get("carbs")));
            day.put("fat", Mapper.round1(sum.get("fat")));
            days.add(day);
        }

        Map<String, Object> totalsOut = new LinkedHashMap<>();
        Map<String, Object> average = new LinkedHashMap<>();
        NUTRIENTS.forEach(n -> {
            totalsOut.put(n, Mapper.round1(totals.get(n)));
            average.put(n, Mapper.round1(totals.get(n) / 7));
        });

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("start", start.toString());
        out.put("end", end.toString());
        out.put("days", days);
        out.put("totals", totalsOut);
        out.put("average", average);
        return out;
    }
}
