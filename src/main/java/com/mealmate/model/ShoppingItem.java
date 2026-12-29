package com.mealmate.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "shopping_list")
public class ShoppingItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "ingredient_name", nullable = false, length = 120)
    private String ingredientName;

    @Column(nullable = false, length = 60)
    private String quantity = "";

    @Column(name = "is_purchased", nullable = false)
    private Boolean isPurchased = false;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public ShoppingItem() {
    }

    public ShoppingItem(User user, String ingredientName, String quantity) {
        this.user = user;
        this.ingredientName = ingredientName;
        this.quantity = quantity;
    }

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public String getIngredientName() {
        return ingredientName;
    }

    public void setIngredientName(String ingredientName) {
        this.ingredientName = ingredientName;
    }

    public String getQuantity() {
        return quantity;
    }

    public void setQuantity(String quantity) {
        this.quantity = quantity;
    }

    public Boolean getIsPurchased() {
        return isPurchased;
    }

    public void setIsPurchased(Boolean isPurchased) {
        this.isPurchased = isPurchased;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
