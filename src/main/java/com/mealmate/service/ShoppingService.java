package com.mealmate.service;

import com.mealmate.model.MealPlan;
import com.mealmate.model.Recipe;
import com.mealmate.model.ShoppingItem;
import com.mealmate.model.User;
import com.mealmate.repo.MealPlanRepository;
import com.mealmate.repo.ShoppingItemRepository;
import com.mealmate.web.ApiException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

/** Grocery shopping list: generate from the meal plan, add a recipe, tick items. */
@Service
public class ShoppingService {

    private final ShoppingItemRepository items;
    private final MealPlanRepository plans;

    public ShoppingService(ShoppingItemRepository items, MealPlanRepository plans) {
        this.items = items;
        this.plans = plans;
    }

    public List<ShoppingItem> listFor(Long userId) {
        return items.findByUserIdOrderByIsPurchasedAscIngredientNameAsc(userId);
    }

    public Map<String, Object> payload(List<ShoppingItem> list) {
        List<Map<String, Object>> rows = list.stream().map(Mapper::item).collect(Collectors.toList());
        long purchased = list.stream().filter(i -> Boolean.TRUE.equals(i.getIsPurchased())).count();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("items", rows);
        out.put("total", rows.size());
        out.put("purchased", purchased);
        out.put("remaining", rows.size() - purchased);
        return out;
    }

    /** "2" or "1.5" - never "2.0" */
    static String formatAmount(double value) {
        if (Math.abs(value - Math.rint(value)) < 1e-9) {
            return String.valueOf((long) Math.rint(value));
        }
        String text = String.format(Locale.ROOT, "%.2f", value);
        while (text.endsWith("0")) {
            text = text.substring(0, text.length() - 1);
        }
        if (text.endsWith(".")) {
            text = text.substring(0, text.length() - 1);
        }
        return text;
    }

    private static class Merge {
        String name;
        String unit;
        double amount;

        Merge(String name, String unit) {
            this.name = name;
            this.unit = unit;
        }
    }

    /** Combine every planned recipe: same ingredient + same unit are added together. */
    private Map<String, Merge> mergeIngredients(Long userId, LocalDate start, LocalDate end) {
        List<MealPlan> planList = (start != null && end != null)
                ? plans.findByUserIdAndMealDateBetween(userId, start, end)
                : plans.findByUserIdOrderByMealDateAscMealTypeAsc(userId);

        Map<String, Merge> merged = new LinkedHashMap<>();
        for (MealPlan plan : planList) {
            Recipe recipe = plan.getRecipe();
            if (recipe == null) {
                continue;
            }
            for (Map<String, Object> ing : Json.list(recipe.getIngredients())) {
                String name = String.valueOf(ing.getOrDefault("name", "")).trim();
                if (name.isEmpty()) {
                    continue;
                }
                String unit = String.valueOf(ing.getOrDefault("unit", "") == null ? "" : ing.getOrDefault("unit", "")).trim();
                double amount = toNumber(ing.get("amount"));

                String key = name.toLowerCase() + "|" + unit.toLowerCase();
                Merge entry = merged.computeIfAbsent(key, k -> new Merge(name, unit));
                entry.amount += amount;
            }
        }
        return merged;
    }

    private static double toNumber(Object value) {
        if (value instanceof Number n) {
            return n.doubleValue();
        }
        try {
            return Double.parseDouble(String.valueOf(value));
        } catch (Exception e) {
            return 0;
        }
    }

    @Transactional
    public Map<String, Object> generate(User user, LocalDate start, LocalDate end) {
        Long userId = user.getId();
        Map<String, Merge> merged = mergeIngredients(userId, start, end);
        if (merged.isEmpty()) {
            throw new ApiException(400, "No meals planned yet. Add meals in the Meal Planner first.");
        }

        List<ShoppingItem> existing = items.findByUserId(userId);
        Map<String, ShoppingItem> byName = new HashMap<>();
        for (ShoppingItem item : existing) {
            byName.put(item.getIngredientName().toLowerCase(), item);
        }

        Set<String> seen = new HashSet<>();
        for (Merge entry : merged.values()) {
            String quantity = formatAmount(entry.amount) + (entry.unit.isEmpty() ? "" : " " + entry.unit);
            String key = entry.name.toLowerCase();
            ShoppingItem row = byName.get(key);
            if (row == null) {
                row = new ShoppingItem(user, entry.name, quantity);
                row.setIsPurchased(false);
            } else {
                row.setIngredientName(entry.name);
                row.setQuantity(quantity);
            }
            items.save(row);
            seen.add(key);
        }

        for (ShoppingItem row : existing) {
            if (!seen.contains(row.getIngredientName().toLowerCase())) {
                items.delete(row);
            }
        }

        Map<String, Object> payload = payload(listFor(userId));
        payload.put("message", "Shopping list generated with " + merged.size() + " combined ingredients.");
        return payload;
    }

    /** Add the ingredients of one recipe (optionally only the names in `only`). */
    @Transactional
    public int addRecipeIngredients(User user, Recipe recipe, List<String> only) {
        Set<String> onlySet = null;
        if (only != null && !only.isEmpty()) {
            onlySet = only.stream().map(s -> s.trim().toLowerCase()).collect(Collectors.toSet());
        }

        List<ShoppingItem> existing = items.findByUserId(user.getId());
        Set<String> have = existing.stream().map(i -> i.getIngredientName().toLowerCase()).collect(Collectors.toSet());

        int added = 0;
        for (Map<String, Object> ing : Json.list(recipe.getIngredients())) {
            String name = String.valueOf(ing.getOrDefault("name", "")).trim();
            if (name.isEmpty() || have.contains(name.toLowerCase())) {
                continue;
            }
            if (onlySet != null && !onlySet.contains(name.toLowerCase())) {
                continue;
            }

            String quantity = formatAmount(toNumber(ing.get("amount")));
            String unit = String.valueOf(ing.getOrDefault("unit", "") == null ? "" : ing.getOrDefault("unit", "")).trim();
            if (!unit.isEmpty()) {
                quantity = quantity + " " + unit;
            }

            ShoppingItem item = new ShoppingItem(user, name, quantity);
            items.save(item);
            have.add(name.toLowerCase());
            added++;
        }
        return added;
    }
}
