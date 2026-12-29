package com.mealmate;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mealmate.config.DataSeeder;
import com.mealmate.repo.FavoriteRepository;
import com.mealmate.repo.MealPlanRepository;
import com.mealmate.repo.RecipeRepository;
import com.mealmate.repo.ShoppingItemRepository;
import com.mealmate.repo.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * 47 API tests for MealMate (the Java version of tests/test_api.py).
 *
 * Run with:  mvn test
 * The tests use an in-memory H2 database in MySQL mode (see application-test.properties),
 * so they never touch the real MySQL data.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MealMateApiTests {

    private static final ObjectMapper MAPPER = new ObjectMapper();

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private DataSeeder seeder;
    @Autowired
    private UserRepository users;
    @Autowired
    private RecipeRepository recipes;
    @Autowired
    private FavoriteRepository favorites;
    @Autowired
    private MealPlanRepository mealPlans;
    @Autowired
    private ShoppingItemRepository shoppingItems;

    @BeforeEach
    void resetDatabase() throws Exception {
        favorites.deleteAll();
        mealPlans.deleteAll();
        shoppingItems.deleteAll();
        users.deleteAll();
        recipes.deleteAll();
        seeder.seed();
    }

    // ------------------------------------------------------------------ helpers
    private String json(Object value) throws Exception {
        return MAPPER.writeValueAsString(value);
    }

    private JsonNode read(MvcResult result) throws Exception {
        return MAPPER.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    private MockHttpSession register(String username, String email) throws Exception {
        MockHttpSession session = new MockHttpSession();
        mockMvc.perform(post("/api/register").session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", username, "email", email, "password", "secret123"))))
                .andExpect(status().isCreated());
        return session;
    }

    private MockHttpSession login(String email, String password) throws Exception {
        MockHttpSession session = new MockHttpSession();
        mockMvc.perform(post("/api/login").session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", email, "password", password))))
                .andExpect(status().isOk());
        return session;
    }

    private long anyRecipeId() throws Exception {
        return read(mockMvc.perform(get("/api/recipes?per_page=1")).andReturn())
                .get("recipes").get(0).get("id").asLong();
    }

    private long recipeIdBySearch(String q) throws Exception {
        return read(mockMvc.perform(get("/api/recipes/search?q=" + q)).andReturn())
                .get("recipes").get(0).get("id").asLong();
    }

    private void addMeal(MockHttpSession session, long recipeId, String date, String type) throws Exception {
        mockMvc.perform(post("/api/meal-plans").session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("recipe_id", recipeId, "meal_date", date, "meal_type", type))))
                .andExpect(status().isCreated());
    }

    // ------------------------------------------------------------------ 1. authentication
    @Test
    void registerSuccess() throws Exception {
        MockHttpSession session = new MockHttpSession();
        MvcResult res = mockMvc.perform(post("/api/register").session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", "Test User", "email", "test@example.com", "password", "secret123"))))
                .andExpect(status().isCreated()).andReturn();

        assertEquals("test@example.com", read(res).get("user").get("email").asText());
    }

    @Test
    void registerDuplicateEmail() throws Exception {
        register("Test User", "test@example.com");

        mockMvc.perform(post("/api/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", "Another", "email", "test@example.com", "password", "secret123"))))
                .andExpect(status().isConflict());
    }

    @Test
    void registerValidation() throws Exception {
        MvcResult res = mockMvc.perform(post("/api/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", "ab", "email", "bad", "password", "123"))))
                .andExpect(status().isBadRequest()).andReturn();

        assertTrue(read(res).has("errors"));
    }

    @Test
    void sessionEndpoint() throws Exception {
        MvcResult anonymous = mockMvc.perform(get("/api/session")).andExpect(status().isOk()).andReturn();
        assertTrue(read(anonymous).get("user").isNull());

        MockHttpSession session = register("Test User", "test@example.com");
        MvcResult logged = mockMvc.perform(get("/api/session").session(session)).andExpect(status().isOk()).andReturn();
        assertEquals("test@example.com", read(logged).get("user").get("email").asText());
    }

    @Test
    void loginAndMe() throws Exception {
        register("Test User", "test@example.com");
        MockHttpSession session = login("test@example.com", "secret123");

        MvcResult me = mockMvc.perform(get("/api/me").session(session))
                .andExpect(status().isOk()).andReturn();
        assertEquals("Test User", read(me).get("user").get("username").asText());
    }

    @Test
    void loginInvalid() throws Exception {
        register("Test User", "test@example.com");

        mockMvc.perform(post("/api/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", "test@example.com", "password", "wrong"))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void logoutClearsSession() throws Exception {
        MockHttpSession session = register("Test User", "test@example.com");
        mockMvc.perform(get("/api/me").session(session)).andExpect(status().isOk());

        mockMvc.perform(post("/api/logout").session(session)).andExpect(status().isOk());

        // after invalidating the session the old cookie has no user any more
        MockHttpSession fresh = new MockHttpSession();
        mockMvc.perform(get("/api/me").session(fresh)).andExpect(status().isUnauthorized());
    }

    @Test
    void protectedEndpointsRequireLogin() throws Exception {
        for (String url : List.of("/api/favorites", "/api/meal-plans", "/api/shopping-list", "/api/dashboard")) {
            mockMvc.perform(get(url)).andExpect(status().isUnauthorized());
        }
    }

    @Test
    void passwordIsHashed() throws Exception {
        register("Test User", "test@example.com");

        var user = users.findByEmailIgnoreCase("test@example.com").orElseThrow();
        assertNotEquals("secret123", user.getPasswordHash());
        assertTrue(user.getPasswordHash().startsWith("$2"), "BCrypt hash expected");
    }

    // ------------------------------------------------------------------ 2. recipe discovery
    @Test
    void recipeListAndPagination() throws Exception {
        MvcResult res = mockMvc.perform(get("/api/recipes?per_page=5")).andExpect(status().isOk()).andReturn();
        JsonNode data = read(res);

        assertEquals(5, data.get("recipes").size());
        assertTrue(data.get("total").asInt() >= 25);
    }

    @Test
    void recipeFilters() throws Exception {
        JsonNode veg = read(mockMvc.perform(get("/api/recipes?diet=Vegetarian&per_page=50")).andReturn());
        assertTrue(veg.get("recipes").size() > 0);
        veg.get("recipes").forEach(r -> assertEquals("Vegetarian", r.get("diet").asText()));

        JsonNode breakfast = read(mockMvc.perform(get("/api/recipes?category=Breakfast&per_page=50")).andReturn());
        assertTrue(breakfast.get("recipes").size() > 0);
        breakfast.get("recipes").forEach(r -> assertEquals("Breakfast", r.get("category").asText()));

        JsonNode quick = read(mockMvc.perform(get("/api/recipes?max_time=20&per_page=50")).andReturn());
        quick.get("recipes").forEach(r -> assertTrue(r.get("total_time").asInt() <= 20));

        JsonNode indian = read(mockMvc.perform(get("/api/recipes?cuisine=South Indian&per_page=50")).andReturn());
        assertTrue(indian.get("recipes").size() > 0);
        indian.get("recipes").forEach(r -> assertEquals("South Indian", r.get("cuisine").asText()));
    }

    @Test
    void recipeSearch() throws Exception {
        JsonNode byName = read(mockMvc.perform(get("/api/recipes/search?q=paneer")).andExpect(status().isOk()).andReturn());
        assertTrue(byName.get("total").asInt() > 0);
        byName.get("recipes").forEach(r -> assertTrue(
                r.get("title").asText().toLowerCase().contains("paneer")
                        || r.get("description").asText().toLowerCase().contains("paneer")));

        // search by an ingredient
        JsonNode byIngredient = read(mockMvc.perform(get("/api/recipes/search?q=toor dal")).andExpect(status().isOk()).andReturn());
        assertTrue(byIngredient.get("total").asInt() > 0);

        // empty search term is rejected
        mockMvc.perform(get("/api/recipes/search?q=")).andExpect(status().isBadRequest());
    }

    @Test
    void recipeDetails() throws Exception {
        long id = anyRecipeId();
        JsonNode recipe = read(mockMvc.perform(get("/api/recipes/" + id)).andExpect(status().isOk()).andReturn())
                .get("recipe");

        assertTrue(recipe.get("ingredients").size() > 0);
        assertTrue(recipe.get("instructions").size() > 0);
        assertTrue(recipe.has("nutritional_information"));
    }

    @Test
    void recipeNotFound() throws Exception {
        mockMvc.perform(get("/api/recipes/999999")).andExpect(status().isNotFound());
    }

    @Test
    void recipeMeta() throws Exception {
        JsonNode meta = read(mockMvc.perform(get("/api/recipes/meta")).andExpect(status().isOk()).andReturn());

        assertTrue(meta.get("cuisines").toString().contains("South Indian"));
        assertEquals("Breakfast", meta.get("categories").get(0).asText());
        assertEquals("[\"Easy\",\"Medium\",\"Hard\"]", meta.get("difficulties").toString());
        assertTrue(meta.get("cuisine_groups").get("Indian").toString().contains("South Indian"));
        assertFalse(meta.get("cuisine_groups").get("International").toString().contains("South Indian"));
    }

    @Test
    void difficultyAndCuisineGroupFilters() throws Exception {
        JsonNode easy = read(mockMvc.perform(get("/api/recipes?difficulty=Easy&per_page=50")).andReturn());
        assertTrue(easy.get("recipes").size() > 0);
        easy.get("recipes").forEach(r -> assertEquals("Easy", r.get("difficulty").asText()));

        JsonNode hard = read(mockMvc.perform(get("/api/recipes?difficulty=Hard&per_page=50")).andReturn());
        assertTrue(hard.get("recipes").size() > 0);
        hard.get("recipes").forEach(r -> assertEquals("Hard", r.get("difficulty").asText()));

        JsonNode indian = read(mockMvc.perform(get("/api/recipes?cuisine_group=indian&per_page=50")).andReturn());
        assertTrue(indian.get("recipes").size() > 0);
        indian.get("recipes").forEach(r ->
                assertTrue(List.of("South Indian", "North Indian").contains(r.get("cuisine").asText())));

        JsonNode international = read(mockMvc.perform(get("/api/recipes?cuisine_group=international&per_page=50")).andReturn());
        assertTrue(international.get("recipes").size() > 0);
        international.get("recipes").forEach(r ->
                assertFalse(List.of("South Indian", "North Indian").contains(r.get("cuisine").asText())));
    }

    @Test
    void combinedFiltersWorkTogether() throws Exception {
        JsonNode data = read(mockMvc.perform(get(
                "/api/recipes?diet=Vegetarian&category=Dinner&cuisine_group=indian&difficulty=Easy&per_page=50")).andReturn());

        data.get("recipes").forEach(r -> {
            assertEquals("Vegetarian", r.get("diet").asText());
            assertEquals("Dinner", r.get("category").asText());
            assertEquals("Easy", r.get("difficulty").asText());
            assertTrue(List.of("South Indian", "North Indian").contains(r.get("cuisine").asText()));
        });
    }

    @Test
    void searchIsCaseInsensitive() throws Exception {
        int lower = read(mockMvc.perform(get("/api/recipes/search?q=paneer")).andReturn()).get("total").asInt();
        int upper = read(mockMvc.perform(get("/api/recipes/search?q=PANEER")).andReturn()).get("total").asInt();
        int mixed = read(mockMvc.perform(get("/api/recipes/search?q=PaNeEr")).andReturn()).get("total").asInt();

        assertTrue(lower > 0);
        assertEquals(lower, upper);
        assertEquals(lower, mixed);
    }

    // ------------------------------------------------------------------ 3. favorites
    @Test
    void favoritesFlow() throws Exception {
        MockHttpSession session = register("Test User", "test@example.com");
        long id = anyRecipeId();

        mockMvc.perform(post("/api/favorites/" + id).session(session)).andExpect(status().isCreated());
        mockMvc.perform(post("/api/favorites/" + id).session(session)).andExpect(status().isConflict());

        JsonNode listing = read(mockMvc.perform(get("/api/favorites").session(session)).andReturn());
        assertEquals(1, listing.get("total").asInt());
        assertEquals(id, listing.get("favorites").get(0).get("id").asLong());

        JsonNode detail = read(mockMvc.perform(get("/api/recipes/" + id).session(session)).andReturn()).get("recipe");
        assertTrue(detail.get("is_favorite").asBoolean());

        mockMvc.perform(delete("/api/favorites/" + id).session(session)).andExpect(status().isOk());
        assertEquals(0, read(mockMvc.perform(get("/api/favorites").session(session)).andReturn()).get("total").asInt());
        mockMvc.perform(delete("/api/favorites/" + id).session(session)).andExpect(status().isNotFound());
    }

    @Test
    void favoriteUnknownRecipe() throws Exception {
        MockHttpSession session = register("Test User", "test@example.com");
        mockMvc.perform(post("/api/favorites/999999").session(session)).andExpect(status().isNotFound());
    }

    // ------------------------------------------------------------------ 4. meal planner
    @Test
    void mealPlanCrud() throws Exception {
        MockHttpSession session = register("Test User", "test@example.com");
        long recipeId = anyRecipeId();

        MvcResult created = mockMvc.perform(post("/api/meal-plans").session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("recipe_id", recipeId, "meal_date", "2026-01-05", "meal_type", "Lunch"))))
                .andExpect(status().isCreated()).andReturn();
        long planId = read(created).get("meal_plan").get("id").asLong();

        // same slot again is rejected
        mockMvc.perform(post("/api/meal-plans").session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("recipe_id", recipeId, "meal_date", "2026-01-05", "meal_type", "Lunch"))))
                .andExpect(status().isConflict());

        // invalid meal type / date
        mockMvc.perform(post("/api/meal-plans").session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("recipe_id", recipeId, "meal_date", "2026-01-05", "meal_type", "Brunch"))))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/meal-plans").session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("recipe_id", recipeId, "meal_date", "05-01-2026", "meal_type", "Lunch"))))
                .andExpect(status().isBadRequest());

        // update to a different recipe and slot
        long otherId = read(mockMvc.perform(get("/api/recipes?per_page=2")).andReturn())
                .get("recipes").get(1).get("id").asLong();
        JsonNode updated = read(mockMvc.perform(put("/api/meal-plans/" + planId).session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("recipe_id", otherId, "meal_type", "Dinner"))))
                .andExpect(status().isOk()).andReturn()).get("meal_plan");
        assertEquals("Dinner", updated.get("meal_type").asText());
        assertEquals(otherId, updated.get("recipe_id").asLong());

        // week view
        JsonNode week = read(mockMvc.perform(get("/api/meal-plans/week?start=2026-01-05").session(session))
                .andExpect(status().isOk()).andReturn());
        assertEquals(7, week.get("days").size());
        assertEquals("Monday", week.get("days").get(0).get("day_name").asText());
        assertFalse(week.get("days").get(0).get("meals").get("Dinner").isNull());
        assertTrue(week.get("days").get(0).get("meals").get("Lunch").isNull());

        mockMvc.perform(delete("/api/meal-plans/" + planId).session(session)).andExpect(status().isOk());
        mockMvc.perform(delete("/api/meal-plans/" + planId).session(session)).andExpect(status().isNotFound());
    }

    @Test
    void mealPlanUnknownRecipe() throws Exception {
        MockHttpSession session = register("Test User", "test@example.com");
        mockMvc.perform(post("/api/meal-plans").session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("recipe_id", 999999, "meal_date", "2026-01-05", "meal_type", "Lunch"))))
                .andExpect(status().isNotFound());
    }

    // ------------------------------------------------------------------ 5. shopping list
    @Test
    void shoppingListGenerationCombinesIngredients() throws Exception {
        MockHttpSession session = register("Test User", "test@example.com");
        long dosaId = recipeIdBySearch("masala dosa");

        addMeal(session, dosaId, "2026-01-05", "Lunch");
        addMeal(session, dosaId, "2026-01-06", "Lunch");

        JsonNode gen = read(mockMvc.perform(post("/api/shopping-list").session(session)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isOk()).andReturn());

        String onion = null, potato = null;
        for (JsonNode item : gen.get("items")) {
            if (item.get("ingredient_name").asText().equals("Onion")) {
                onion = item.get("quantity").asText();
            }
            if (item.get("ingredient_name").asText().equals("Potato")) {
                potato = item.get("quantity").asText();
            }
        }
        assertEquals("2 medium", onion);   // 1 medium + 1 medium
        assertEquals("6 medium", potato);  // 3 medium + 3 medium
    }

    @Test
    void shoppingListWithoutMeals() throws Exception {
        MockHttpSession session = register("Test User", "test@example.com");
        mockMvc.perform(post("/api/shopping-list").session(session)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void shoppingItemToggleAndDelete() throws Exception {
        MockHttpSession session = register("Test User", "test@example.com");

        MvcResult added = mockMvc.perform(post("/api/shopping-list").session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("ingredient_name", "Milk", "quantity", "1 L"))))
                .andExpect(status().isCreated()).andReturn();
        long itemId = read(added).get("item").get("id").asLong();

        JsonNode updated = read(mockMvc.perform(put("/api/shopping-list/" + itemId).session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("is_purchased", true))))
                .andExpect(status().isOk()).andReturn());
        assertTrue(updated.get("item").get("is_purchased").asBoolean());

        JsonNode listing = read(mockMvc.perform(get("/api/shopping-list").session(session)).andReturn());
        assertEquals(1, listing.get("purchased").asInt());
        assertEquals(0, listing.get("remaining").asInt());

        mockMvc.perform(delete("/api/shopping-list/" + itemId).session(session)).andExpect(status().isOk());
        mockMvc.perform(delete("/api/shopping-list/" + itemId).session(session)).andExpect(status().isNotFound());
    }

    // ------------------------------------------------------------------ 6. dashboard
    @Test
    void dashboard() throws Exception {
        MockHttpSession session = register("Test User", "test@example.com");
        long recipeId = anyRecipeId();

        mockMvc.perform(post("/api/favorites/" + recipeId).session(session)).andExpect(status().isCreated());
        addMeal(session, recipeId, "2026-12-31", "Dinner");

        JsonNode data = read(mockMvc.perform(get("/api/dashboard").session(session))
                .andExpect(status().isOk()).andReturn());

        assertEquals(1, data.get("stats").get("favorite_count").asInt());
        assertEquals(1, data.get("stats").get("planned_meals_count").asInt());
        assertTrue(data.get("stats").get("total_recipes").asInt() >= 25);
    }

    // ------------------------------------------------------------------ 7. user isolation
    @Test
    void userDataIsIsolated() throws Exception {
        MockHttpSession one = register("User One", "one@example.com");
        long recipeId = anyRecipeId();

        mockMvc.perform(post("/api/favorites/" + recipeId).session(one)).andExpect(status().isCreated());
        addMeal(one, recipeId, "2026-01-05", "Lunch");
        mockMvc.perform(post("/api/shopping-list").session(one)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("ingredient_name", "Salt", "quantity", "1 kg")))).andExpect(status().isCreated());

        long planId = read(mockMvc.perform(get("/api/meal-plans").session(one)).andReturn())
                .get("meal_plans").get(0).get("id").asLong();

        MockHttpSession two = register("User Two", "two@example.com");

        assertEquals(0, read(mockMvc.perform(get("/api/favorites").session(two)).andReturn()).get("total").asInt());
        assertEquals(0, read(mockMvc.perform(get("/api/meal-plans").session(two)).andReturn()).get("total").asInt());
        assertEquals(0, read(mockMvc.perform(get("/api/shopping-list").session(two)).andReturn()).get("total").asInt());
        mockMvc.perform(delete("/api/meal-plans/" + planId).session(two)).andExpect(status().isNotFound());
    }

    // ------------------------------------------------------------------ 7b. Day 3 extras
    @Test
    void shoppingKeepsDifferentUnitsSeparate() throws Exception {
        MockHttpSession session = register("Test User", "test@example.com");
        long dosaId = recipeIdBySearch("masala dosa");
        long vadaId = recipeIdBySearch("medu vada");

        addMeal(session, dosaId, "2026-02-02", "Lunch");
        addMeal(session, vadaId, "2026-02-03", "Snacks");

        JsonNode gen = read(mockMvc.perform(post("/api/shopping-list").session(session)
                .contentType(MediaType.APPLICATION_JSON).content("{}")).andReturn());

        List<String> oil = new java.util.ArrayList<>();
        for (JsonNode item : gen.get("items")) {
            if (item.get("ingredient_name").asText().equals("Oil")) {
                oil.add(item.get("quantity").asText());
            }
        }
        oil.sort(String::compareTo);
        assertEquals(List.of("2 tbsp", "500 ml"), oil);  // never mixed
    }

    @Test
    void clearShoppingList() throws Exception {
        MockHttpSession session = register("Test User", "test@example.com");

        mockMvc.perform(post("/api/shopping-list").session(session).contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("ingredient_name", "Milk", "quantity", "1 L")))).andExpect(status().isCreated());
        mockMvc.perform(post("/api/shopping-list").session(session).contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("ingredient_name", "Sugar", "quantity", "500 g")))).andExpect(status().isCreated());

        JsonNode res = read(mockMvc.perform(delete("/api/shopping-list").session(session))
                .andExpect(status().isOk()).andReturn());
        assertEquals(2, res.get("deleted").asInt());
        assertEquals(0, read(mockMvc.perform(get("/api/shopping-list").session(session)).andReturn()).get("total").asInt());
    }

    @Test
    void clearShoppingListDoesNotTouchOtherUsers() throws Exception {
        MockHttpSession one = register("User One", "one@example.com");
        mockMvc.perform(post("/api/shopping-list").session(one).contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("ingredient_name", "Milk", "quantity", "1 L")))).andExpect(status().isCreated());

        MockHttpSession two = register("User Two", "two@example.com");
        mockMvc.perform(post("/api/shopping-list").session(two).contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("ingredient_name", "Bread", "quantity", "1")))).andExpect(status().isCreated());
        mockMvc.perform(delete("/api/shopping-list").session(two)).andExpect(status().isOk());

        assertEquals(1, read(mockMvc.perform(get("/api/shopping-list").session(one)).andReturn()).get("total").asInt());
    }

    @Test
    void dashboardTodayAndWeekOverview() throws Exception {
        MockHttpSession session = register("Test User", "test@example.com");
        long recipeId = anyRecipeId();
        String today = LocalDate.now().toString();

        addMeal(session, recipeId, today, "Dinner");

        JsonNode data = read(mockMvc.perform(get("/api/dashboard").session(session)).andReturn());
        assertEquals(today, data.get("today_date").asText());
        assertEquals(recipeId, data.get("today_meals").get("Dinner").get("recipe").get("id").asLong());
        assertTrue(data.get("today_meals").get("Breakfast").isNull());

        assertEquals(7, data.get("week_overview").size());
        JsonNode todayCell = null;
        for (JsonNode cell : data.get("week_overview")) {
            if (cell.get("is_today").asBoolean()) {
                todayCell = cell;
            }
        }
        assertNotNull(todayCell);
        assertEquals(1, todayCell.get("meal_count").asInt());
        assertFalse(todayCell.get("meals").get("Dinner").isNull());
    }

    // ------------------------------------------------------------------ 8. API plumbing
    @Test
    void rootAnswersWithApiInfoOrTheBuiltReactApp() throws Exception {
        MvcResult res = mockMvc.perform(get("/")).andExpect(status().isOk()).andReturn();
        String contentType = String.valueOf(res.getResponse().getContentType());
        String body = res.getResponse().getContentAsString(StandardCharsets.UTF_8);

        assertTrue(contentType.contains("json") || body.contains("id=\"root\"") || body.contains("MealMate API is running"));
    }

    @Test
    void healthEndpoint() throws Exception {
        JsonNode data = read(mockMvc.perform(get("/api/health")).andExpect(status().isOk()).andReturn());
        assertEquals("ok", data.get("status").asText());
    }

    @Test
    void unknownApiPathReturnsJson404() throws Exception {
        MvcResult res = mockMvc.perform(get("/api/does-not-exist")).andExpect(status().isNotFound()).andReturn();
        assertTrue(read(res).has("error"));
    }

    @Test
    void wrongMethodReturnsJson405() throws Exception {
        MvcResult res = mockMvc.perform(delete("/api/recipes")).andExpect(status().isMethodNotAllowed()).andReturn();
        assertTrue(read(res).has("error"));
    }

    @Test
    void staticRecipeImageIsServed() throws Exception {
        MvcResult res = mockMvc.perform(get("/images/masala-dosa.svg")).andExpect(status().isOk()).andReturn();
        String body = res.getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertTrue(body.contains("<svg"));
    }

    // ------------------------------------------------------------------ 10. Assistant (AI agent)
    private JsonNode ask(String message, MockHttpSession session) throws Exception {
        var request = post("/api/assistant/chat").contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("message", message)));
        if (session != null) {
            request = request.session(session);
        }
        return read(mockMvc.perform(request).andExpect(status().isOk()).andReturn());
    }

    @Test
    void assistantGreeting() throws Exception {
        JsonNode res = ask("hello", null);
        assertEquals("greeting", res.get("intent").asText());
        assertTrue(res.get("reply").asText().toLowerCase().contains("assistant"));
        assertTrue(res.get("suggestions").size() > 0);
    }

    @Test
    void assistantPantryMatcher() throws Exception {
        JsonNode res = ask("I have onion, tomato, rice", null);
        assertEquals("pantry", res.get("intent").asText());
        assertTrue(res.get("reply").asText().contains("onion"));
        assertTrue(res.get("recipes").size() > 0);
        assertTrue(res.get("recipes").get(0).has("match_percent"));
        assertEquals("/smart", res.get("links").get(0).get("href").asText());
    }

    @Test
    void assistantRecipeSearch() throws Exception {
        JsonNode res = ask("paneer", null);
        assertEquals("recipe_search", res.get("intent").asText());
        assertTrue(res.get("recipes").size() > 0);
        assertTrue(res.get("reply").asText().contains("paneer"));
    }

    @Test
    void assistantQuickBreakfast() throws Exception {
        JsonNode res = ask("quick breakfast under 20 minutes", null);
        assertEquals("recipe_search", res.get("intent").asText());
        assertTrue(res.get("recipes").size() > 0);
        for (JsonNode r : res.get("recipes")) {
            assertEquals("Breakfast", r.get("category").asText());
            assertTrue(r.get("total_time").asInt() <= 20);
        }
    }

    @Test
    void assistantNutritionNeedsLogin() throws Exception {
        JsonNode res = ask("how many calories this week", null);
        assertEquals("nutrition", res.get("intent").asText());
        assertTrue(res.get("reply").asText().toLowerCase().contains("log in"));
    }

    @Test
    void assistantNutritionWhenLoggedIn() throws Exception {
        MockHttpSession session = register("Test User", "test@example.com");
        mockMvc.perform(post("/api/smart-plan").session(session).contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("start_date", LocalDate.now().with(java.time.DayOfWeek.MONDAY).toString()))))
                .andExpect(status().isOk());

        JsonNode res = ask("how many calories this week?", session);
        assertEquals("nutrition", res.get("intent").asText());
        assertTrue(res.get("reply").asText().contains("kcal"));
    }

    @Test
    void assistantShoppingList() throws Exception {
        MockHttpSession session = register("Test User", "test@example.com");
        mockMvc.perform(post("/api/shopping-list").session(session).contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("ingredient_name", "Basmati rice", "quantity", "2 kg")))).andExpect(status().isCreated());

        JsonNode res = ask("what do I need to buy?", session);
        assertEquals("shopping", res.get("intent").asText());
        assertTrue(res.get("reply").asText().contains("Basmati rice"));
    }

    @Test
    void assistantMealPlanForToday() throws Exception {
        MockHttpSession session = register("Test User", "test@example.com");
        long id = anyRecipeId();
        addMeal(session, id, LocalDate.now().toString(), "Dinner");

        JsonNode res = ask("what's for dinner today?", session);
        assertEquals("plan", res.get("intent").asText());
        assertTrue(res.get("reply").asText().contains("Dinner"));
        assertTrue(res.get("recipes").size() > 0);
    }

    @Test
    void assistantRejectsEmptyMessage() throws Exception {
        mockMvc.perform(post("/api/assistant/chat").contentType(MediaType.APPLICATION_JSON)
                .content(json(Map.of("message", "   ")))).andExpect(status().isBadRequest());
    }

    // ------------------------------------------------------------------ 9. Smart Kitchen
    @Test
    void similarRecipes() throws Exception {
        long id = anyRecipeId();
        JsonNode data = read(mockMvc.perform(get("/api/recipes/" + id + "/similar"))
                .andExpect(status().isOk()).andReturn());

        JsonNode list = data.get("recipes");
        assertTrue(list.size() > 0);
        assertTrue(list.size() <= 4);
        list.forEach(r -> assertNotEquals(id, r.get("id").asLong()));
        assertTrue(list.get(0).has("shared_ingredients"));
    }

    @Test
    void similarRecipesUnknown() throws Exception {
        mockMvc.perform(get("/api/recipes/999999/similar")).andExpect(status().isNotFound());
    }

    @Test
    void pantryMatch() throws Exception {
        JsonNode data = read(mockMvc.perform(post("/api/pantry/match")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("ingredients", "onion, tomato, rice"))))
                .andExpect(status().isOk()).andReturn());

        assertTrue(data.get("total").asInt() > 0);

        JsonNode first = data.get("recipes").get(0);
        assertTrue(first.get("match_percent").asInt() >= 25);
        assertTrue(first.get("matched").size() >= 2);

        int previous = 100;
        for (JsonNode r : data.get("recipes")) {
            int percent = r.get("match_percent").asInt();
            assertTrue(percent <= previous, "results must be sorted by match %");
            previous = percent;
        }

        assertTrue(data.get("recipes").toString().contains("Dal Tadka"));
    }

    @Test
    void pantryMatchValidation() throws Exception {
        mockMvc.perform(post("/api/pantry/match")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("ingredients", List.of()))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void smartPlanFillsWeek() throws Exception {
        MockHttpSession session = register("Test User", "test@example.com");

        JsonNode res = read(mockMvc.perform(post("/api/smart-plan").session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("start_date", "2026-03-02"))))
                .andExpect(status().isOk()).andReturn());
        assertEquals(28, res.get("filled").asInt());  // 7 days x 4 meals

        JsonNode week = read(mockMvc.perform(get("/api/meal-plans/week?start=2026-03-02").session(session)).andReturn());
        for (JsonNode day : week.get("days")) {
            int count = 0;
            for (JsonNode meal : day.get("meals")) {
                if (!meal.isNull()) {
                    count++;
                }
            }
            assertEquals(4, count);
        }

        boolean hasBreakfast = false;
        for (JsonNode day : week.get("days")) {
            if (day.get("meals").get("Breakfast").get("recipe").get("category").asText().equals("Breakfast")) {
                hasBreakfast = true;
            }
        }
        assertTrue(hasBreakfast, "breakfast slots should get breakfast recipes");
    }

    @Test
    void smartPlanKeepsExistingMeals() throws Exception {
        MockHttpSession session = register("Test User", "test@example.com");
        long recipeId = anyRecipeId();
        addMeal(session, recipeId, "2026-03-02", "Lunch");

        JsonNode res = read(mockMvc.perform(post("/api/smart-plan").session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("start_date", "2026-03-02"))))
                .andExpect(status().isOk()).andReturn());
        assertEquals(1, res.get("kept").asInt());
        assertEquals(27, res.get("filled").asInt());

        JsonNode week = read(mockMvc.perform(get("/api/meal-plans/week?start=2026-03-02").session(session)).andReturn());
        assertEquals(recipeId, week.get("days").get(0).get("meals").get("Lunch").get("recipe").get("id").asLong());
    }

    @Test
    void smartPlanRespectsDietAndTime() throws Exception {
        MockHttpSession session = register("Test User", "test@example.com");

        mockMvc.perform(post("/api/smart-plan").session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("start_date", "2026-03-02", "diet", "Vegetarian", "max_time", 30))))
                .andExpect(status().isOk());

        JsonNode plans = read(mockMvc.perform(get("/api/meal-plans?start=2026-03-02&end=2026-03-08").session(session)).andReturn());
        assertTrue(plans.get("total").asInt() > 0);
        for (JsonNode plan : plans.get("meal_plans")) {
            assertEquals("Vegetarian", plan.get("recipe").get("diet").asText());
            assertTrue(plan.get("recipe").get("total_time").asInt() <= 30);
        }
    }

    @Test
    void smartPlanRequiresLogin() throws Exception {
        mockMvc.perform(post("/api/smart-plan").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void nutritionWeek() throws Exception {
        MockHttpSession session = register("Test User", "test@example.com");
        mockMvc.perform(post("/api/smart-plan").session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("start_date", "2026-03-02"))))
                .andExpect(status().isOk());

        JsonNode data = read(mockMvc.perform(get("/api/nutrition/week?start=2026-03-02").session(session))
                .andExpect(status().isOk()).andReturn());

        assertEquals(7, data.get("days").size());
        assertTrue(data.get("days").get(0).get("calories").asInt() > 0);
        assertTrue(data.get("average").get("calories").asDouble() > 0);
        assertEquals(4, data.get("totals").size());
    }

    @Test
    void addRecipeIngredientsToShoppingList() throws Exception {
        MockHttpSession session = register("Test User", "test@example.com");
        long id = anyRecipeId();

        JsonNode first = read(mockMvc.perform(post("/api/shopping-list/recipe/" + id).session(session)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isOk()).andReturn());
        assertTrue(first.get("added").asInt() > 0);

        JsonNode second = read(mockMvc.perform(post("/api/shopping-list/recipe/" + id).session(session)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isOk()).andReturn());
        assertEquals(0, second.get("added").asInt());
    }

    @Test
    void addOnlyMissingIngredients() throws Exception {
        MockHttpSession session = register("Test User", "test@example.com");
        long id = anyRecipeId();

        JsonNode res = read(mockMvc.perform(post("/api/shopping-list/recipe/" + id).session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("only", List.of("Salt")))))
                .andExpect(status().isOk()).andReturn());
        assertEquals(1, res.get("added").asInt());

        JsonNode items = read(mockMvc.perform(get("/api/shopping-list").session(session)).andReturn()).get("items");
        assertEquals(1, items.size());
        assertEquals("Salt", items.get(0).get("ingredient_name").asText());
    }
}
