package com.mealmate.service;

import com.mealmate.model.MealPlan;
import com.mealmate.repo.MealPlanRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.util.*;

/** The 7-day x 4-slot meal planner view. */
@Service
public class PlannerService {

    public static final List<String> MEAL_TYPES = List.of("Breakfast", "Lunch", "Dinner", "Snacks");
    private static final DateTimeFormatter SHORT = DateTimeFormatter.ofPattern("dd MMM", Locale.ENGLISH);

    private final MealPlanRepository plans;

    public PlannerService(MealPlanRepository plans) {
        this.plans = plans;
    }

    public static LocalDate mondayOf(LocalDate day) {
        LocalDate date = day == null ? LocalDate.now() : day;
        return date.minusDays(date.getDayOfWeek().getValue() - 1L);
    }

    public static String dayName(LocalDate date) {
        return date.getDayOfWeek().getDisplayName(TextStyle.FULL, Locale.ENGLISH);
    }

    public Map<String, Object> week(Long userId, LocalDate requestedStart) {
        LocalDate start = mondayOf(requestedStart);
        LocalDate end = start.plusDays(6);

        List<MealPlan> weekPlans = plans.findByUserIdAndMealDateBetween(userId, start, end);
        Map<String, MealPlan> bySlot = new HashMap<>();
        for (MealPlan p : weekPlans) {
            bySlot.put(p.getMealDate() + "|" + p.getMealType(), p);
        }

        LocalDate today = LocalDate.now();
        List<Map<String, Object>> days = new ArrayList<>();

        for (int i = 0; i < 7; i++) {
            LocalDate date = start.plusDays(i);
            Map<String, Object> meals = new LinkedHashMap<>();
            for (String type : MEAL_TYPES) {
                MealPlan plan = bySlot.get(date + "|" + type);
                meals.put(type, plan == null ? null : Mapper.plan(plan));
            }

            Map<String, Object> day = new LinkedHashMap<>();
            day.put("date", date.toString());
            day.put("day_name", dayName(date));
            day.put("short_date", date.format(SHORT));
            day.put("is_today", date.equals(today));
            day.put("meals", meals);
            days.add(day);
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("start", start.toString());
        out.put("end", end.toString());
        out.put("days", days);
        out.put("meal_types", MEAL_TYPES);
        return out;
    }
}
