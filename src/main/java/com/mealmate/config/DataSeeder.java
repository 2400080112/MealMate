package com.mealmate.config;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mealmate.model.Recipe;
import com.mealmate.repo.RecipeRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.InputStream;
import java.util.List;
import java.util.Map;

/** Inserts the 28 sample recipes from src/main/resources/seed/recipes.json - once. */
@Component
public class DataSeeder implements CommandLineRunner {

    private final RecipeRepository recipes;
    private final ObjectMapper mapper = new ObjectMapper();

    public DataSeeder(RecipeRepository recipes) {
        this.recipes = recipes;
    }

    @Override
    public void run(String... args) throws Exception {
        seedIfEmpty();
    }

    /** Seeds only when the recipes table is empty (restarting never duplicates data). */
    public int seedIfEmpty() throws Exception {
        if (recipes.count() > 0) {
            return 0;
        }
        return seed();
    }

    /** Insert all recipes from the JSON file. Returns how many were added. */
    public int seed() throws Exception {
        try (InputStream in = new ClassPathResource("seed/recipes.json").getInputStream()) {
            List<Map<String, Object>> data = mapper.readValue(in, new TypeReference<>() {
            });

            for (Map<String, Object> item : data) {
                Recipe r = new Recipe();
                r.setTitle(str(item.get("title")));
                r.setDescription(str(item.get("description")));
                r.setImageUrl(str(item.get("imageUrl")));
                r.setCuisine(str(item.get("cuisine")));
                r.setCategory(str(item.get("category")));
                r.setDiet(str(item.get("diet")));
                r.setPreparationTime(num(item.get("preparationTime")));
                r.setCookingTime(num(item.get("cookingTime")));
                r.setDifficulty(str(item.get("difficulty")));
                r.setServings(num(item.get("servings")));
                r.setRating(item.get("rating") == null ? 4.0 : ((Number) item.get("rating")).doubleValue());
                r.setIngredients(mapper.writeValueAsString(item.get("ingredients")));
                r.setInstructions(mapper.writeValueAsString(item.get("instructions")));
                r.setNutritionalInformation(mapper.writeValueAsString(item.get("nutritionalInformation")));
                recipes.save(r);
            }
            return data.size();
        }
    }

    private static String str(Object value) {
        return value == null ? "" : String.valueOf(value);
    }

    private static Integer num(Object value) {
        return value instanceof Number n ? n.intValue() : 0;
    }
}
