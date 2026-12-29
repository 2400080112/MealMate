package com.mealmate.web;

import com.mealmate.model.MealPlan;
import com.mealmate.model.Recipe;
import com.mealmate.model.User;
import com.mealmate.repo.MealPlanRepository;
import com.mealmate.repo.RecipeRepository;
import com.mealmate.service.Mapper;
import com.mealmate.service.PlannerService;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/meal-plans")
public class MealPlanController {

    private final MealPlanRepository plans;
    private final RecipeRepository recipes;
    private final PlannerService plannerService;
    private final AuthHelper auth;

    public MealPlanController(MealPlanRepository plans, RecipeRepository recipes,
                              PlannerService plannerService, AuthHelper auth) {
        this.plans = plans;
        this.recipes = recipes;
        this.plannerService = plannerService;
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

    @GetMapping
    public Map<String, Object> list(@RequestParam(required = false) String start,
                                    @RequestParam(required = false) String end,
                                    HttpSession session) {
        User user = auth.require(session);
        LocalDate from = parseDate(start);
        LocalDate to = parseDate(end);

        List<MealPlan> found = plans.findByUserIdOrderByMealDateAscMealTypeAsc(user.getId()).stream()
                .filter(p -> from == null || !p.getMealDate().isBefore(from))
                .filter(p -> to == null || !p.getMealDate().isAfter(to))
                .collect(Collectors.toList());

        List<Map<String, Object>> rows = found.stream().map(Mapper::plan).collect(Collectors.toList());

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("meal_plans", rows);
        out.put("total", rows.size());
        return out;
    }

    @GetMapping("/week")
    public Map<String, Object> week(@RequestParam(required = false) String start, HttpSession session) {
        User user = auth.require(session);
        return plannerService.week(user.getId(), parseDate(start));
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> create(@RequestBody(required = false) Map<String, Object> body,
                                                      HttpSession session) {
        User user = auth.require(session);
        Map<String, Object> data = body == null ? Map.of() : body;

        Long recipeId = Params.asLong(data.get("recipe_id"));
        LocalDate mealDate = parseDate(Params.text(data.get("meal_date")));
        String mealType = Params.text(data.get("meal_type"));

        if (recipeId == null) {
            throw new ApiException(400, "recipe_id is required.");
        }
        if (mealDate == null) {
            throw new ApiException(400, "meal_date must be a valid date in YYYY-MM-DD format.");
        }
        if (mealType == null || !PlannerService.MEAL_TYPES.contains(mealType)) {
            throw new ApiException(400, "meal_type must be one of: " + String.join(", ", PlannerService.MEAL_TYPES) + ".");
        }

        Recipe recipe = recipes.findById(recipeId)
                .orElseThrow(() -> new ApiException(404, "Recipe not found."));

        Optional<MealPlan> clash = plans.findByUserIdAndMealDateAndMealType(user.getId(), mealDate, mealType);
        if (clash.isPresent()) {
            Map<String, Object> conflict = new LinkedHashMap<>();
            conflict.put("error", mealType + " on " + mealDate + " already has a meal. Edit or remove it first.");
            conflict.put("existing", Mapper.plan(clash.get()));
            return ResponseEntity.status(409).body(conflict);
        }

        MealPlan plan = plans.save(new MealPlan(user, recipe, mealDate, mealType));

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("message", "'" + recipe.getTitle() + "' added to " + mealType + ".");
        out.put("meal_plan", Mapper.plan(plan));
        return ResponseEntity.status(201).body(out);
    }

    @PutMapping("/{id}")
    public Map<String, Object> update(@PathVariable Long id, @RequestBody(required = false) Map<String, Object> body,
                                      HttpSession session) {
        User user = auth.require(session);
        MealPlan plan = plans.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ApiException(404, "Meal plan entry not found."));

        Map<String, Object> data = body == null ? Map.of() : body;

        Long recipeId = data.get("recipe_id") != null ? Params.asLong(data.get("recipe_id")) : plan.getRecipe().getId();
        LocalDate newDate = data.get("meal_date") != null ? parseDate(Params.text(data.get("meal_date"))) : plan.getMealDate();
        String newType = data.get("meal_type") != null ? Params.text(data.get("meal_type")) : plan.getMealType();

        if (newDate == null) {
            throw new ApiException(400, "meal_date must be a valid date in YYYY-MM-DD format.");
        }
        if (newType == null || !PlannerService.MEAL_TYPES.contains(newType)) {
            throw new ApiException(400, "meal_type must be one of: " + String.join(", ", PlannerService.MEAL_TYPES) + ".");
        }

        Recipe recipe = recipes.findById(recipeId)
                .orElseThrow(() -> new ApiException(404, "Recipe not found."));

        Optional<MealPlan> clash = plans.findByUserIdAndMealDateAndMealType(user.getId(), newDate, newType);
        if (clash.isPresent() && !clash.get().getId().equals(plan.getId())) {
            throw new ApiException(409, "That slot already has a different meal.");
        }

        plan.setRecipe(recipe);
        plan.setMealDate(newDate);
        plan.setMealType(newType);
        plans.save(plan);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("message", "Meal plan updated.");
        out.put("meal_plan", Mapper.plan(plan));
        return out;
    }

    @DeleteMapping("/{id}")
    public Map<String, Object> delete(@PathVariable Long id, HttpSession session) {
        User user = auth.require(session);
        MealPlan plan = plans.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ApiException(404, "Meal plan entry not found."));

        plans.delete(plan);
        return Map.of("message", "Meal removed from your plan.");
    }
}
