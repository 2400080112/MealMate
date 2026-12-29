package com.mealmate.web;

import com.mealmate.model.User;
import com.mealmate.service.DashboardService;
import jakarta.servlet.http.HttpSession;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api")
public class DashboardController {

    private final DashboardService dashboardService;
    private final AuthHelper auth;

    public DashboardController(DashboardService dashboardService, AuthHelper auth) {
        this.dashboardService = dashboardService;
        this.auth = auth;
    }

    @GetMapping("/dashboard")
    public Map<String, Object> dashboard(HttpSession session) {
        User user = auth.require(session);
        return dashboardService.dashboard(user);
    }
}
