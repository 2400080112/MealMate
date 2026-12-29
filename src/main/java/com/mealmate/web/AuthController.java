package com.mealmate.web;

import com.mealmate.model.User;
import com.mealmate.repo.UserRepository;
import com.mealmate.service.Mapper;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api")
public class AuthController {

    private static final Pattern EMAIL = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[A-Za-z]{2,}$");

    private final UserRepository users;
    private final AuthHelper auth;
    private final PasswordEncoder encoder = new BCryptPasswordEncoder();

    public AuthController(UserRepository users, AuthHelper auth) {
        this.users = users;
        this.auth = auth;
    }

    @PostMapping("/register")
    public ResponseEntity<Map<String, Object>> register(@RequestBody(required = false) Map<String, Object> body,
                                                        HttpSession session) {
        Map<String, Object> data = body == null ? Map.of() : body;
        String username = String.valueOf(data.getOrDefault("username", "")).trim();
        String email = String.valueOf(data.getOrDefault("email", "")).trim().toLowerCase();
        String password = String.valueOf(data.getOrDefault("password", ""));

        Map<String, String> errors = new LinkedHashMap<>();
        if (username.length() < 3) {
            errors.put("username", "Username must be at least 3 characters long.");
        }
        if (!EMAIL.matcher(email).matches()) {
            errors.put("email", "Please enter a valid email address.");
        }
        if (password.length() < 6) {
            errors.put("password", "Password must be at least 6 characters long.");
        }
        if (!errors.isEmpty()) {
            throw new ApiException(400, "Please fix the highlighted fields.", errors);
        }
        if (users.existsByEmailIgnoreCase(email)) {
            throw new ApiException(409, "An account with this email already exists.");
        }

        User user = new User(username, email, encoder.encode(password));
        users.save(user);

        session.setAttribute(AuthHelper.SESSION_USER_ID, user.getId());
        session.setAttribute(AuthHelper.SESSION_USERNAME, user.getUsername());

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("message", "Account created successfully.");
        out.put("user", Mapper.user(user));
        return ResponseEntity.status(201).body(out);
    }

    @PostMapping("/login")
    public Map<String, Object> login(@RequestBody(required = false) Map<String, Object> body, HttpSession session) {
        Map<String, Object> data = body == null ? Map.of() : body;
        String email = String.valueOf(data.getOrDefault("email", "")).trim().toLowerCase();
        String password = String.valueOf(data.getOrDefault("password", ""));

        if (email.isEmpty() || password.isEmpty()) {
            throw new ApiException(400, "Email and password are required.");
        }

        User user = users.findByEmailIgnoreCase(email).orElse(null);
        if (user == null || !encoder.matches(password, user.getPasswordHash())) {
            throw new ApiException(401, "Invalid email or password.");
        }

        session.setAttribute(AuthHelper.SESSION_USER_ID, user.getId());
        session.setAttribute(AuthHelper.SESSION_USERNAME, user.getUsername());

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("message", "Logged in successfully.");
        out.put("user", Mapper.user(user));
        return out;
    }

    @PostMapping("/logout")
    public Map<String, Object> logout(HttpSession session) {
        session.invalidate();
        return Map.of("message", "Logged out successfully.");
    }

    @GetMapping("/me")
    public Map<String, Object> me(HttpSession session) {
        return Map.of("user", Mapper.user(auth.require(session)));
    }

    /** Public: who is logged in? (user = null when nobody is). Used by the React app on load. */
    @GetMapping("/session")
    public Map<String, Object> sessionInfo(HttpSession session) {
        User user = auth.optional(session);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("user", user == null ? null : Mapper.user(user));
        return out;
    }
}
