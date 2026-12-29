package com.mealmate.repo;

import com.mealmate.model.ShoppingItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ShoppingItemRepository extends JpaRepository<ShoppingItem, Long> {
    List<ShoppingItem> findByUserIdOrderByIsPurchasedAscIngredientNameAsc(Long userId);

    List<ShoppingItem> findByUserId(Long userId);

    Optional<ShoppingItem> findByIdAndUserId(Long id, Long userId);

    long deleteByUserId(Long userId);
}
