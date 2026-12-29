package com.mealmate.web;

import com.mealmate.model.Recipe;
import com.mealmate.model.ShoppingItem;
import com.mealmate.model.User;
import com.mealmate.repo.RecipeRepository;
import com.mealmate.repo.ShoppingItemRepository;
import com.mealmate.service.Mapper;
import com.mealmate.service.ShoppingService;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/shopping-list")
public class ShoppingController {

    private final ShoppingItemRepository items;
    private final RecipeRepository recipes;
    private final ShoppingService shoppingService;
    private final AuthHelper auth;

    public ShoppingController(ShoppingItemRepository items, RecipeRepository recipes,
                              ShoppingService shoppingService, AuthHelper auth) {
        this.items = items;
        this.recipes = recipes;
        this.shoppingService = shoppingService;
        this.auth = auth;
    }

    private static LocalDate parseDate(Object value) {
        String text = Params.text(value);
        if (text == null || text.isBlank()) {
            return null;
        }
        try {
            return LocalDate.parse(text);
        } catch (DateTimeParseException e) {
            return null;
        }
    }

    @GetMapping
    public Map<String, Object> list(HttpSession session) {
        User user = auth.require(session);
        return shoppingService.payload(shoppingService.listFor(user.getId()));
    }

    /**
     * Two uses:
     *   {} or {"start_date": .., "end_date": ..}         -> generate / refresh from the meal plan
     *   {"ingredient_name": "..", "quantity": ".."}      -> add one manual item
     */
    @PostMapping
    public ResponseEntity<Map<String, Object>> create(@RequestBody(required = false) Map<String, Object> body,
                                                      HttpSession session) {
        User user = auth.require(session);
        Map<String, Object> data = body == null ? Map.of() : body;

        String ingredientName = Params.text(data.get("ingredient_name"));
        if (ingredientName != null && !ingredientName.isBlank()) {
            if (ingredientName.length() > 120) {
                throw new ApiException(400, "ingredient_name is too long.");
            }
            String quantity = Params.text(data.get("quantity"));
            ShoppingItem item = items.save(new ShoppingItem(user, ingredientName, quantity == null ? "" : quantity));

            Map<String, Object> out = new LinkedHashMap<>();
            out.put("message", "'" + ingredientName + "' added to your shopping list.");
            out.put("item", Mapper.item(item));
            return ResponseEntity.status(201).body(out);
        }

        Map<String, Object> payload = shoppingService.generate(user, parseDate(data.get("start_date")),
                parseDate(data.get("end_date")));
        return ResponseEntity.ok(payload);
    }

    @PutMapping("/{id}")
    public Map<String, Object> update(@PathVariable Long id, @RequestBody(required = false) Map<String, Object> body,
                                      HttpSession session) {
        User user = auth.require(session);
        ShoppingItem item = items.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ApiException(404, "Shopping list item not found."));

        Map<String, Object> data = body == null ? Map.of() : body;

        if (data.containsKey("is_purchased")) {
            item.setIsPurchased(Params.asBool(data.get("is_purchased")));
        }
        if (data.containsKey("quantity")) {
            item.setQuantity(Params.text(data.get("quantity")) == null ? "" : Params.text(data.get("quantity")));
        }
        if (data.containsKey("ingredient_name")) {
            String name = Params.text(data.get("ingredient_name"));
            if (name == null || name.isBlank()) {
                throw new ApiException(400, "ingredient_name cannot be empty.");
            }
            item.setIngredientName(name);
        }

        items.save(item);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("message", "Shopping list item updated.");
        out.put("item", Mapper.item(item));
        return out;
    }

    @DeleteMapping("/{id}")
    public Map<String, Object> delete(@PathVariable Long id, HttpSession session) {
        User user = auth.require(session);
        ShoppingItem item = items.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ApiException(404, "Shopping list item not found."));

        items.delete(item);
        return Map.of("message", "Item removed from your shopping list.");
    }

    /** Clear the whole list of the logged-in user. */
    @DeleteMapping
    @Transactional
    public Map<String, Object> clear(HttpSession session) {
        User user = auth.require(session);
        long deleted = items.deleteByUserId(user.getId());

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("message", "Cleared " + deleted + " item(s) from your shopping list.");
        out.put("deleted", deleted);
        return out;
    }

    /** Add a recipe's ingredients; body {"only": ["Salt", "Oil"]} adds just those. */
    @PostMapping("/recipe/{recipeId}")
    public Map<String, Object> addRecipeIngredients(@PathVariable Long recipeId,
                                                    @RequestBody(required = false) Map<String, Object> body,
                                                    HttpSession session) {
        User user = auth.require(session);
        Recipe recipe = recipes.findById(recipeId)
                .orElseThrow(() -> new ApiException(404, "Recipe not found."));

        Map<String, Object> data = body == null ? Map.of() : body;
        List<String> only = null;
        if (data.get("only") instanceof List<?> raw) {
            only = raw.stream().map(String::valueOf).toList();
        }

        int added = shoppingService.addRecipeIngredients(user, recipe, only);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("message", "Added " + added + " ingredient(s) from '" + recipe.getTitle() + "' to your shopping list.");
        out.put("added", added);
        return out;
    }
}
