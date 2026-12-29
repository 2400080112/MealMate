package com.mealmate.web;

import com.mealmate.model.User;
import com.mealmate.repo.UserRepository;
import jakarta.servlet.http.HttpSession;
import org.springframework.stereotype.Component;

import java.util.Optional;

/** Reads the logged-in user from the HTTP session (the Java version of Flask's session). */
@Component
public class AuthHelper {

    public static final String SESSION_USER_ID = "userId";
    public static final String SESSION_USERNAME = "username";

    private final UserRepository users;

    public AuthHelper(UserRepository users) {
        this.users = users;
    }

    /** The logged-in user, or 401 when nobody is signed in. */
    public User require(HttpSession session) {
        Long id = session == null ? null : (Long) session.getAttribute(SESSION_USER_ID);
        if (id == null) {
            throw new ApiException(401, "Authentication required. Please log in.");
        }
        Optional<User> user = users.findById(id);
        if (user.isEmpty()) {
            session.invalidate();
            throw new ApiException(401, "Authentication required. Please log in.");
        }
        return user.get();
    }

    /** The logged-in user, or null (for public endpoints that personalise the answer). */
    public User optional(HttpSession session) {
        Long id = session == null ? null : (Long) session.getAttribute(SESSION_USER_ID);
        return id == null ? null : users.findById(id).orElse(null);
    }
}
