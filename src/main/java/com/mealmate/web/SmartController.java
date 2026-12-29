package com.mealmate.web;

import com.mealmate.model.Recipe;
import com.mealmate.model.User;
import com.mealmate.repo.RecipeRepository;
import com.mealmate.service.SmartService;
import jakarta.servlet.http.HttpSession;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** "Smart Kitchen": similar recipes, pantry matcher, auto meal plan, weekly nutrition. */
@RestController
@RequestMapping("/api")
public class SmartController {

    private final RecipeRepository recipes;
    private final SmartService smartService;
    private final AuthHelper auth;

    public SmartController(RecipeRepository recipes, SmartService smartService, AuthHelper auth) {
        this.recipes = recipes;
        this.smartService = smartService;
        this.auth = auth;
    }

    private static LocalDate parseDate(String text) {
        if (text == null || text.isBlank()) {
            return null;
        }
        try {
            return LocalDate.parse(text.trim());
        } catch (DateTimeParseException e) {
            return null;
        }
    }

    @GetMapping("/recipes/{id}/similar")
    public Map<String, Object> similar(@PathVariable Long id) {
        Recipe recipe = recipes.findById(id)
                .orElseThrow(() -> new ApiException(404, "Recipe not found."));
        return Map.of("recipes", smartService.similar(recipe));
    }

    @PostMapping("/pantry/match")
    public Map<String, Object> pantryMatch(@RequestBody(required = false) Map<String, Object> body) {
        Map<String, Object> data = body == null ? Map.of() : body;
        Object raw = data.get("ingredients");

        List<String> pantry = new ArrayList<>();
        if (raw instanceof List<?> list) {
            list.forEach(v -> pantry.add(String.valueOf(v)));
        } else if (raw != null) {
            for (String part : String.valueOf(raw).split("[,\\n;]")) {
                pantry.add(part);
            }
        }
        return smartService.pantryMatch(pantry);
    }

    @PostMapping("/smart-plan")
    public Map<String, Object> smartPlan(@RequestBody(required = false) Map<String, Object> body,
                                         HttpSession session) {
        User user = auth.require(session);
        Map<String, Object> data = body == null ? Map.of() : body;

        LocalDate start = parseDate(Params.text(data.get("start_date")));
        String diet = Params.text(data.get("diet"));
        Integer maxTime = Params.asInt(data.get("max_time"));
        boolean replace = Params.asBool(data.get("replace"));

        List<String> mealTypes = new ArrayList<>();
        if (data.get("meal_types") instanceof List<?> list) {
            list.forEach(v -> mealTypes.add(String.valueOf(v)));
        }

        return smartService.smartPlan(user, start, diet, maxTime, replace, mealTypes);
    }

    @GetMapping("/nutrition/week")
    public Map<String, Object> nutritionWeek(@RequestParam(required = false) String start, HttpSession session) {
        User user = auth.require(session);
        return smartService.nutritionWeek(user.getId(), parseDate(start));
    }
}
