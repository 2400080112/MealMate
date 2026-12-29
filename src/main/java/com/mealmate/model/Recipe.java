package com.mealmate.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "recipes")
public class Recipe {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String description;

    @Column(name = "image_url", nullable = false, length = 300)
    private String imageUrl = "/images/fallback.svg";

    @Column(nullable = false, length = 60)
    private String cuisine;

    /** Breakfast / Lunch / Dinner / Snacks */
    @Column(nullable = false, length = 40)
    private String category;

    /** Vegetarian / Non-Vegetarian */
    @Column(nullable = false, length = 20)
    private String diet;

    @Column(name = "preparation_time", nullable = false)
    private Integer preparationTime = 0;

    @Column(name = "cooking_time", nullable = false)
    private Integer cookingTime = 0;

    @Column(nullable = false, length = 20)
    private String difficulty = "Easy";

    @Column(nullable = false)
    private Integer servings = 2;

    @Column(nullable = false)
    private Double rating = 4.0;

    /** JSON text: [{"name": "...", "amount": 1, "unit": "cup"}, ...] */
    @Column(nullable = false, columnDefinition = "TEXT")
    private String ingredients = "[]";

    /** JSON text: ["step 1", "step 2", ...] */
    @Column(nullable = false, columnDefinition = "TEXT")
    private String instructions = "[]";

    /** JSON text: {"calories": "320 kcal", "protein": "8 g", ...} */
    @Column(name = "nutritional_information", nullable = false, columnDefinition = "TEXT")
    private String nutritionalInformation = "{}";

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public Long getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getImageUrl() {
        return imageUrl;
    }

    public void setImageUrl(String imageUrl) {
        this.imageUrl = imageUrl;
    }

    public String getCuisine() {
        return cuisine;
    }

    public void setCuisine(String cuisine) {
        this.cuisine = cuisine;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public String getDiet() {
        return diet;
    }

    public void setDiet(String diet) {
        this.diet = diet;
    }

    public Integer getPreparationTime() {
        return preparationTime;
    }

    public void setPreparationTime(Integer preparationTime) {
        this.preparationTime = preparationTime;
    }

    public Integer getCookingTime() {
        return cookingTime;
    }

    public void setCookingTime(Integer cookingTime) {
        this.cookingTime = cookingTime;
    }

    public String getDifficulty() {
        return difficulty;
    }

    public void setDifficulty(String difficulty) {
        this.difficulty = difficulty;
    }

    public Integer getServings() {
        return servings;
    }

    public void setServings(Integer servings) {
        this.servings = servings;
    }

    public Double getRating() {
        return rating;
    }

    public void setRating(Double rating) {
        this.rating = rating;
    }

    public String getIngredients() {
        return ingredients;
    }

    public void setIngredients(String ingredients) {
        this.ingredients = ingredients;
    }

    public String getInstructions() {
        return instructions;
    }

    public void setInstructions(String instructions) {
        this.instructions = instructions;
    }

    public String getNutritionalInformation() {
        return nutritionalInformation;
    }

    public void setNutritionalInformation(String nutritionalInformation) {
        this.nutritionalInformation = nutritionalInformation;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public int getTotalTime() {
        return (preparationTime == null ? 0 : preparationTime) + (cookingTime == null ? 0 : cookingTime);
    }
}
