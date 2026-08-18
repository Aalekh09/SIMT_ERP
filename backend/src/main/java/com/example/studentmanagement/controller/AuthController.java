package com.example.studentmanagement.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.studentmanagement.security.JwtService;
import com.example.studentmanagement.service.AuthenticationService;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthenticationService authenticationService;
    private final JwtService jwtService;

    public AuthController(AuthenticationService authenticationService, JwtService jwtService) {
        this.authenticationService = authenticationService;
        this.jwtService = jwtService;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest request) {
        try {
            var user = authenticationService.authenticate(request.loginId(), request.password());
            return ResponseEntity.ok(new LoginResponse(jwtService.generate(user), "Bearer",
                    jwtService.getExpirationSeconds(), user.role().name(), user.username()));
        } catch (IllegalArgumentException exception) {
            return ResponseEntity.status(401).body(new ErrorResponse("Invalid login ID or password"));
        }
    }

    public record LoginRequest(String loginId, String password) {}
    public record LoginResponse(String accessToken, String tokenType, long expiresIn,
            String role, String displayName) {}
    public record ErrorResponse(String message) {}
}
