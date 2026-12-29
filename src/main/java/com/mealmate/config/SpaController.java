package com.mealmate.config;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

import java.io.File;
import java.nio.file.Files;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * The React app uses client-side routing, so every page URL must return index.html.
 * If the frontend has not been built yet, a short JSON message explains what to do.
 */
@Controller
public class SpaController {

    @GetMapping({"/", "/login", "/register", "/recipes", "/recipes/{id}", "/favorites",
            "/meal-planner", "/shopping-list", "/dashboard", "/smart"})
    public ResponseEntity<?> index() {
        File file = new File("frontend/dist/index.html");
        if (file.exists()) {
            try {
                return ResponseEntity.ok()
                        .contentType(MediaType.TEXT_HTML)
                        .body(Files.readString(file.toPath()));
            } catch (Exception ignored) {
                // fall through to the JSON message
            }
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("message", "MealMate API is running.");
        out.put("frontend", "not built yet - run: cd frontend && npm install && npm run dev (or npm run build)");
        out.put("health", "/api/health");
        return ResponseEntity.ok(out);
    }
}
