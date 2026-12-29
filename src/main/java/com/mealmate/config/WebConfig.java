package com.mealmate.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Serves the React build (frontend/dist) and the recipe images (frontend/public/images).
 * In development Vite serves them on port 5173 instead.
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/images/**")
                .addResourceLocations("file:frontend/public/images/", "file:frontend/dist/images/");

        // old rows saved by the Python version used /static/images/... - keep them working
        registry.addResourceHandler("/static/images/**")
                .addResourceLocations("file:frontend/public/images/", "file:frontend/dist/images/");

        registry.addResourceHandler("/assets/**")
                .addResourceLocations("file:frontend/dist/assets/");

        registry.addResourceHandler("/**")
                .addResourceLocations("file:frontend/dist/");
    }
}
