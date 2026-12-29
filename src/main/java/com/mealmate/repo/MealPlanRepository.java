package com.mealmate.repo;

import com.mealmate.model.MealPlan;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface MealPlanRepository extends JpaRepository<MealPlan, Long> {
    List<MealPlan> findByUserIdOrderByMealDateAscMealTypeAsc(Long userId);

    List<MealPlan> findByUserIdAndMealDateBetween(Long userId, LocalDate start, LocalDate end);

    Optional<MealPlan> findByUserIdAndMealDateAndMealType(Long userId, LocalDate mealDate, String mealType);

    Optional<MealPlan> findByIdAndUserId(Long id, Long userId);

    List<MealPlan> findByUserIdAndMealDateGreaterThanEqualOrderByMealDateAscMealTypeAsc(Long userId, LocalDate from);

    long countByUserId(Long userId);
}
