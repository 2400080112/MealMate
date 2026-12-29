package com.mealmate;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * MealMate - Recipe Discovery and Meal Planning App.
 *
 * Backend: Spring Boot REST API + Spring Data JPA + MySQL.
 * Frontend: React (Vite) app in the `frontend/` folder.
 *
 * Run:      mvn spring-boot:run     (http://127.0.0.1:8080)
 * Frontend: cd frontend && npm run dev   (http://localhost:5173)
 */
@SpringBootApplication
public class MealMateApplication {
    public static void main(String[] args) {
        SpringApplication.run(MealMateApplication.class, args);
    }
}
