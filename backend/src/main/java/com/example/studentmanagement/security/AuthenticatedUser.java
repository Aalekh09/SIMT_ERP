package com.example.studentmanagement.security;

import com.example.studentmanagement.model.UserRole;

public record AuthenticatedUser(String username, UserRole role, Long studentId, Long teacherId) {
    public AuthenticatedUser(String username, UserRole role, Long studentId) {
        this(username, role, studentId, null);
    }
}
