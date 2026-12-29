package com.mealmate.service;

import com.mealmate.model.Favorite;
import com.mealmate.model.MealPlan;
import com.mealmate.model.ShoppingItem;
import com.mealmate.model.User;
import com.mealmate.repo.FavoriteRepository;
import com.mealmate.repo.MealPlanRepository;
import com.mealmate.repo.RecipeRepository;
import com.mealmate.repo.ShoppingItemRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

/** Dashboard: live statistics, today's meals, the week overview and shopping progress. */
@Service
public class DashboardService {

    private static final DateTimeFormatter SHORT = DateTimeFormatter.ofPattern("dd MMM", Locale.ENGLISH);

    private final RecipeRepository recipes;
    private final FavoriteRepository favorites;
    private final MealPlanRepository plans;
    private final ShoppingItemRepository items;

    public DashboardService(RecipeRepository recipes, FavoriteRepository favorites,
                            MealPlanRepository plans, ShoppingItemRepository items) {
        this.recipes = recipes;
        this.favorites = favorites;
        this.plans = plans;
        this.items = items;
    }

    public Map<String, Object> dashboard(User user) {
        LocalDate today = LocalDate.now();
        Long userId = user.getId();

        long favoriteCount = favorites.countByUserId(userId);
        long plannedCount = plans.countByUserId(userId);

        // upcoming meals (today onwards)
        List<MealPlan> upcoming = plans
                .findByUserIdAndMealDateGreaterThanEqualOrderByMealDateAscMealTypeAsc(userId, today)
                .stream().limit(6).collect(Collectors.toList());

        // this week (Monday .. Sunday)
        LocalDate weekStart = PlannerService.mondayOf(today);
        LocalDate weekEnd = weekStart.plusDays(6);
        List<MealPlan> weekPlans = plans.findByUserIdAndMealDateBetween(userId, weekStart, weekEnd);

        Map<String, MealPlan> bySlot = new HashMap<>();
        for (MealPlan p : weekPlans) {
            bySlot.put(p.getMealDate() + "|" + p.getMealType(), p);
        }

        List<Map<String, Object>> weekOverview = new ArrayList<>();
        for (int i = 0; i < 7; i++) {
            LocalDate date = weekStart.plusDays(i);
            Map<String, Object> meals = new LinkedHashMap<>();
            int count = 0;
            for (String type : PlannerService.MEAL_TYPES) {
                MealPlan plan = bySlot.get(date + "|" + type);
                String title = plan == null || plan.getRecipe() == null ? null : plan.getRecipe().getTitle();
                meals.put(type, title);
                if (title != null) {
                    count++;
                }
            }
            Map<String, Object> cell = new LinkedHashMap<>();
            cell.put("date", date.toString());
            cell.put("day_name", PlannerService.dayName(date));
            cell.put("short_date", date.format(SHORT));
            cell.put("is_today", date.equals(today));
            cell.put("meal_count", count);
            cell.put("meals", meals);
            weekOverview.add(cell);
        }

        Map<String, Object> todayMeals = new LinkedHashMap<>();
        for (String type : PlannerService.MEAL_TYPES) {
            MealPlan plan = bySlot.get(today + "|" + type);
            todayMeals.put(type, plan == null ? null : Mapper.plan(plan));
        }

        List<ShoppingItem> shopping = items.findByUserId(userId);
        long purchased = shopping.stream().filter(i -> Boolean.TRUE.equals(i.getIsPurchased())).count();

        List<Map<String, Object>> preview = shopping.stream()
                .filter(i -> !Boolean.TRUE.equals(i.getIsPurchased()))
                .limit(8)
                .map(Mapper::item)
                .collect(Collectors.toList());

        Map<String, Object> shoppingSummary = new LinkedHashMap<>();
        shoppingSummary.put("total", shopping.size());
        shoppingSummary.put("purchased", purchased);
        shoppingSummary.put("remaining", shopping.size() - purchased);
        shoppingSummary.put("items", preview);

        List<Map<String, Object>> recent = favorites.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .limit(4)
                .map(Favorite::getRecipe)
                .filter(Objects::nonNull)
                .map(r -> Mapper.recipe(r, false, true))
                .collect(Collectors.toList());

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("total_recipes", recipes.count());
        stats.put("favorite_count", favoriteCount);
        stats.put("planned_meals_count", plannedCount);

        List<Map<String, Object>> upcomingOut = new ArrayList<>();
        for (MealPlan p : upcoming) {
            Map<String, Object> m = Mapper.plan(p);
            m.put("day_name", PlannerService.dayName(p.getMealDate()));
            upcomingOut.add(m);
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("user", Mapper.user(user));
        out.put("today_date", today.toString());
        out.put("stats", stats);
        out.put("today_meals", todayMeals);
        out.put("week_overview", weekOverview);
        out.put("upcoming_meals", upcomingOut);
        out.put("shopping_summary", shoppingSummary);
        out.put("recent_favorites", recent);
        return out;
    }
}
