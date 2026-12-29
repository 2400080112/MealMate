package com.mealmate.web;

import com.mealmate.model.Favorite;
import com.mealmate.model.Recipe;
import com.mealmate.model.User;
import com.mealmate.repo.FavoriteRepository;
import com.mealmate.repo.RecipeRepository;
import com.mealmate.service.Mapper;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/favorites")
public class FavoriteController {

    private final FavoriteRepository favorites;
    private final RecipeRepository recipes;
    private final AuthHelper auth;

    public FavoriteController(FavoriteRepository favorites, RecipeRepository recipes, AuthHelper auth) {
        this.favorites = favorites;
        this.recipes = recipes;
        this.auth = auth;
    }

    @GetMapping
    public Map<String, Object> list(HttpSession session) {
        User user = auth.require(session);
        List<Map<String, Object>> rows = favorites.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .filter(f -> f.getRecipe() != null)
                .map(f -> Mapper.recipe(f.getRecipe(), false, true))
                .collect(Collectors.toList());

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("favorites", rows);
        out.put("total", rows.size());
        return out;
    }

    @PostMapping("/{recipeId}")
    public ResponseEntity<Map<String, Object>> add(@PathVariable Long recipeId, HttpSession session) {
        User user = auth.require(session);
        Recipe recipe = recipes.findById(recipeId)
                .orElseThrow(() -> new ApiException(404, "Recipe not found."));

        if (favorites.findByUserIdAndRecipeId(user.getId(), recipeId).isPresent()) {
            throw new ApiException(409, "This recipe is already in your favorites.");
        }

        Favorite favorite = favorites.save(new Favorite(user, recipe));

        Map<String, Object> favoriteMap = new LinkedHashMap<>();
        favoriteMap.put("id", favorite.getId());
        favoriteMap.put("recipe_id", recipe.getId());
        favoriteMap.put("created_at", favorite.getCreatedAt().toString());
        favoriteMap.put("recipe", Mapper.recipe(recipe, false, true));

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("message", "'" + recipe.getTitle() + "' added to favorites.");
        out.put("favorite", favoriteMap);
        return ResponseEntity.status(201).body(out);
    }

    @DeleteMapping("/{recipeId}")
    public Map<String, Object> remove(@PathVariable Long recipeId, HttpSession session) {
        User user = auth.require(session);
        Favorite favorite = favorites.findByUserIdAndRecipeId(user.getId(), recipeId)
                .orElseThrow(() -> new ApiException(404, "This recipe is not in your favorites."));

        favorites.delete(favorite);
        return Map.of("message", "Recipe removed from favorites.");
    }
}
