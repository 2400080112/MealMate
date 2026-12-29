package com.mealmate.web;

import com.mealmate.model.User;
import com.mealmate.service.AssistantService;
import jakarta.servlet.http.HttpSession;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/** The MealMate Assistant chat endpoint used by the widget on every page. */
@RestController
@RequestMapping("/api/assistant")
public class AssistantController {

    private final AssistantService assistant;
    private final AuthHelper auth;

    public AssistantController(AssistantService assistant, AuthHelper auth) {
        this.assistant = assistant;
        this.auth = auth;
    }

    @PostMapping("/chat")
    public Map<String, Object> chat(@RequestBody(required = false) Map<String, Object> body, HttpSession session) {
        String message = Params.text(body == null ? null : body.get("message"));
        if (message == null || message.isBlank()) {
            throw new ApiException(400, "Please type a message.");
        }
        User user = auth.optional(session);   // the assistant also answers when nobody is logged in
        return assistant.answer(message, user);
    }
}
