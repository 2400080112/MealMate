package com.mealmate.service;

import com.mealmate.model.MealPlan;
import com.mealmate.model.Recipe;
import com.mealmate.model.ShoppingItem;
import com.mealmate.model.User;

import java.util.LinkedHashMap;
import java.util.Map;

/** Turns JPA entities into the JSON shape the React app expects. */
public final class Mapper {

    private Mapper() {
    }

    public static Map<String, Object> user(User u) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", u.getId());
        m.put("username", u.getUsername());
        m.put("email", u.getEmail());
        m.put("created_at", u.getCreatedAt() == null ? null : u.getCreatedAt().toString());
        return m;
    }

    public static Map<String, Object> recipe(Recipe r, boolean full, Boolean isFavorite) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.getId());
        m.put("title", r.getTitle());
        m.put("description", r.getDescription());
        m.put("image_url", r.getImageUrl());
        m.put("cuisine", r.getCuisine());
        m.put("category", r.getCategory());
        m.put("diet", r.getDiet());
        m.put("preparation_time", r.getPreparationTime());
        m.put("cooking_time", r.getCookingTime());
        m.put("total_time", r.getTotalTime());
        m.put("difficulty", r.getDifficulty());
        m.put("servings", r.getServings());
        m.put("rating", round1(r.getRating()));
        if (isFavorite != null) {
            m.put("is_favorite", isFavorite);
        }
        if (full) {
            m.put("ingredients", Json.list(r.getIngredients()));
            m.put("instructions", Json.stringList(r.getInstructions()));
            m.put("nutritional_information", Json.map(r.getNutritionalInformation()));
        }
        return m;
    }

    public static Map<String, Object> plan(MealPlan p) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", p.getId());
        m.put("recipe_id", p.getRecipe().getId());
        m.put("meal_date", p.getMealDate().toString());
        m.put("meal_type", p.getMealType());
        m.put("recipe", recipe(p.getRecipe(), false, null));
        return m;
    }

    public static Map<String, Object> item(ShoppingItem i) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", i.getId());
        m.put("ingredient_name", i.getIngredientName());
        m.put("quantity", i.getQuantity());
        m.put("is_purchased", Boolean.TRUE.equals(i.getIsPurchased()));
        return m;
    }

    public static double round1(Double value) {
        double v = value == null ? 0 : value;
        return Math.round(v * 10) / 10.0;
    }
}
