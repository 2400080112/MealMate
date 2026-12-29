package com.mealmate.service;

import com.mealmate.model.Favorite;
import com.mealmate.model.Recipe;
import com.mealmate.repo.FavoriteRepository;
import com.mealmate.repo.RecipeRepository;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

/** Recipe discovery: search, filters, sorting, pagination and the filter options. */
@Service
public class RecipeService {

    public static final List<String> INDIAN_CUISINES = List.of("South Indian", "North Indian");
    public static final List<String> DIFFICULTIES = List.of("Easy", "Medium", "Hard");
    public static final List<String> MEAL_TYPES = List.of("Breakfast", "Lunch", "Dinner", "Snacks");

    private final RecipeRepository recipes;
    private final FavoriteRepository favorites;

    public RecipeService(RecipeRepository recipes, FavoriteRepository favorites) {
        this.recipes = recipes;
        this.favorites = favorites;
    }

    public Set<Long> favoriteIds(Long userId) {
        if (userId == null) {
            return Collections.emptySet();
        }
        return favorites.findByUserId(userId).stream()
                .map(f -> f.getRecipe().getId())
                .collect(Collectors.toSet());
    }

    /** Builds a safe JPA Specification from the filter values (no string SQL anywhere). */
    private Specification<Recipe> buildSpec(String q, String diet, String category, String cuisineGroup,
                                            String cuisine, String difficulty, Integer maxTime) {
        return (root, query, cb) -> {
            List<Predicate> where = new ArrayList<>();

            if (q != null && !q.isBlank()) {
                String like = "%" + q.toLowerCase() + "%";
                Expression<String> title = cb.lower(root.get("title"));
                Expression<String> description = cb.lower(root.get("description").as(String.class));
                Expression<String> cuisineCol = cb.lower(root.get("cuisine"));
                Expression<String> ingredients = cb.lower(root.get("ingredients").as(String.class));
                where.add(cb.or(
                        cb.like(title, like),
                        cb.like(description, like),
                        cb.like(cuisineCol, like),
                        cb.like(ingredients, like)
                ));
            }
            if (notBlank(diet)) {
                where.add(cb.equal(root.get("diet"), diet));
            }
            if (notBlank(category)) {
                where.add(cb.equal(root.get("category"), category));
            }
            if (notBlank(cuisine)) {
                where.add(cb.equal(root.get("cuisine"), cuisine));
            }
            if ("indian".equalsIgnoreCase(cuisineGroup)) {
                where.add(root.get("cuisine").in(INDIAN_CUISINES));
            } else if ("international".equalsIgnoreCase(cuisineGroup)) {
                where.add(cb.not(root.get("cuisine").in(INDIAN_CUISINES)));
            }
            if (notBlank(difficulty)) {
                where.add(cb.equal(root.get("difficulty"), difficulty));
            }
            if (maxTime != null && maxTime > 0) {
                Expression<Integer> total = cb.sum(root.get("preparationTime"), root.get("cookingTime"));
                where.add(cb.lessThanOrEqualTo(total, maxTime));
            }

            return cb.and(where.toArray(new Predicate[0]));
        };
    }

    public Map<String, Object> search(String q, String diet, String category, String cuisineGroup, String cuisine,
                                      String difficulty, Integer maxTime, String sort,
                                      int page, int perPage, Long userId) {

        Specification<Recipe> spec = buildSpec(q, diet, category, cuisineGroup, cuisine, difficulty, maxTime);
        List<Recipe> found = new ArrayList<>(recipes.findAll(spec));

        Comparator<Recipe> byRating = Comparator
                .comparing((Recipe r) -> r.getRating() == null ? 0 : r.getRating()).reversed()
                .thenComparing(r -> r.getTitle().toLowerCase());
        Comparator<Recipe> byTime = Comparator.comparingInt(Recipe::getTotalTime);
        Comparator<Recipe> byTitle = Comparator.comparing(r -> r.getTitle().toLowerCase());
        Comparator<Recipe> byNewest = Comparator.comparing((Recipe r) -> r.getId()).reversed();

        switch (sort == null ? "rating" : sort) {
            case "time" -> found.sort(byTime);
            case "title" -> found.sort(byTitle);
            case "newest" -> found.sort(byNewest);
            default -> found.sort(byRating);
        }

        int safePerPage = Math.max(1, Math.min(perPage, 50));
        int safePage = Math.max(1, page);
        int total = found.size();
        int pages = total == 0 ? 0 : (int) Math.ceil(total / (double) safePerPage);
        int from = Math.min((safePage - 1) * safePerPage, total);
        int to = Math.min(from + safePerPage, total);

        Set<Long> favIds = favoriteIds(userId);
        List<Map<String, Object>> list = found.subList(from, to).stream()
                .map(r -> Mapper.recipe(r, false, favIds.contains(r.getId())))
                .collect(Collectors.toList());

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("recipes", list);
        out.put("total", total);
        out.put("page", safePage);
        out.put("per_page", safePerPage);
        out.put("pages", pages);
        return out;
    }

    public Map<String, Object> meta() {
        List<Recipe> all = recipes.findAll();

        List<String> cuisines = all.stream().map(Recipe::getCuisine).distinct().sorted().collect(Collectors.toList());
        List<String> categories = all.stream().map(Recipe::getCategory).distinct()
                .sorted(Comparator.comparingInt(c -> {
                    int i = MEAL_TYPES.indexOf(c);
                    return i < 0 ? 99 : i;
                }))
                .collect(Collectors.toList());

        Map<String, Object> groups = new LinkedHashMap<>();
        groups.put("Indian", cuisines.stream().filter(INDIAN_CUISINES::contains).collect(Collectors.toList()));
        groups.put("International", cuisines.stream().filter(c -> !INDIAN_CUISINES.contains(c)).collect(Collectors.toList()));

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("cuisines", cuisines);
        out.put("cuisine_groups", groups);
        out.put("categories", categories);
        out.put("diets", List.of("Vegetarian", "Non-Vegetarian"));
        out.put("difficulties", DIFFICULTIES);
        out.put("total", all.size());
        return out;
    }

    private static boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }
}
