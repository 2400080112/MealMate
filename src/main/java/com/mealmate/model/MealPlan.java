package com.mealmate.model;

import jakarta.persistence.*;

import java.time.LocalDate;

@Entity
@Table(name = "meal_plans",
        uniqueConstraints = @UniqueConstraint(name = "uq_mealplan_slot", columnNames = {"user_id", "meal_date", "meal_type"}))
public class MealPlan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(optional = false)
    @JoinColumn(name = "recipe_id", nullable = false)
    private Recipe recipe;

    @Column(name = "meal_date", nullable = false)
    private LocalDate mealDate;

    /** Breakfast / Lunch / Dinner / Snacks */
    @Column(name = "meal_type", nullable = false, length = 20)
    private String mealType;

    public MealPlan() {
    }

    public MealPlan(User user, Recipe recipe, LocalDate mealDate, String mealType) {
        this.user = user;
        this.recipe = recipe;
        this.mealDate = mealDate;
        this.mealType = mealType;
    }

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public Recipe getRecipe() {
        return recipe;
    }

    public void setRecipe(Recipe recipe) {
        this.recipe = recipe;
    }

    public LocalDate getMealDate() {
        return mealDate;
    }

    public void setMealDate(LocalDate mealDate) {
        this.mealDate = mealDate;
    }

    public String getMealType() {
        return mealType;
    }

    public void setMealType(String mealType) {
        this.mealType = mealType;
    }
}
