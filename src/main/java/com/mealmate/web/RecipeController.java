package com.mealmate.web;

import com.mealmate.model.Recipe;
import com.mealmate.model.User;
import com.mealmate.repo.FavoriteRepository;
import com.mealmate.repo.RecipeRepository;
import com.mealmate.service.Mapper;
import com.mealmate.service.RecipeService;
import jakarta.servlet.http.HttpSession;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/recipes")
public class RecipeController {

    private final RecipeRepository recipes;
    private final FavoriteRepository favorites;
    private final RecipeService recipeService;
    private final AuthHelper auth;

    public RecipeController(RecipeRepository recipes, FavoriteRepository favorites,
                            RecipeService recipeService, AuthHelper auth) {
        this.recipes = recipes;
        this.favorites = favorites;
        this.recipeService = recipeService;
        this.auth = auth;
    }

    @GetMapping
    public Map<String, Object> list(@RequestParam(required = false) String q,
                                    @RequestParam(required = false) String diet,
                                    @RequestParam(required = false) String category,
                                    @RequestParam(name = "cuisine_group", required = false) String cuisineGroup,
                                    @RequestParam(required = false) String cuisine,
                                    @RequestParam(required = false) String difficulty,
                                    @RequestParam(name = "max_time", required = false) Integer maxTime,
                                    @RequestParam(required = false, defaultValue = "rating") String sort,
                                    @RequestParam(required = false, defaultValue = "1") int page,
                                    @RequestParam(name = "per_page", required = false, defaultValue = "12") int perPage,
                                    HttpSession session) {
        User user = auth.optional(session);
        return recipeService.search(q, diet, category, cuisineGroup, cuisine, difficulty, maxTime,
                sort, page, perPage, user == null ? null : user.getId());
    }

    @GetMapping("/search")
    public Map<String, Object> search(@RequestParam(required = false) String q,
                                      @RequestParam(required = false) String diet,
                                      @RequestParam(required = false) String category,
                                      @RequestParam(name = "cuisine_group", required = false) String cuisineGroup,
                                      @RequestParam(required = false) String cuisine,
                                      @RequestParam(required = false) String difficulty,
                                      @RequestParam(name = "max_time", required = false) Integer maxTime,
                                      @RequestParam(required = false, defaultValue = "rating") String sort,
                                      @RequestParam(required = false, defaultValue = "1") int page,
                                      @RequestParam(name = "per_page", required = false, defaultValue = "12") int perPage,
                                      HttpSession session) {
        if (q == null || q.isBlank()) {
            throw new ApiException(400, "Please provide a search term (q).");
        }
        return list(q, diet, category, cuisineGroup, cuisine, difficulty, maxTime, sort, page, perPage, session);
    }

    @GetMapping("/meta")
    public Map<String, Object> meta() {
        return recipeService.meta();
    }

    @GetMapping("/{id}")
    public Map<String, Object> detail(@PathVariable Long id, HttpSession session) {
        Recipe recipe = recipes.findById(id)
                .orElseThrow(() -> new ApiException(404, "Recipe not found."));

        User user = auth.optional(session);
        boolean isFavorite = user != null
                && favorites.findByUserIdAndRecipeId(user.getId(), recipe.getId()).isPresent();

        return Map.of("recipe", Mapper.recipe(recipe, true, isFavorite));
    }
}
