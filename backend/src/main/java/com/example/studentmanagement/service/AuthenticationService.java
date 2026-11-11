package com.example.studentmanagement.service;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.Locale;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.example.studentmanagement.model.Student;
import com.example.studentmanagement.model.UserRole;
import com.example.studentmanagement.repository.AppUserRepository;
import com.example.studentmanagement.repository.StudentRepository;
import com.example.studentmanagement.security.AuthenticatedUser;

@Service
public class AuthenticationService {
    private static final DateTimeFormatter DISPLAY_DOB = DateTimeFormatter.ofPattern("dd-MM-uuuu");

    private final AppUserRepository userRepository;
    private final StudentRepository studentRepository;
    private final PasswordEncoder passwordEncoder;

    public AuthenticationService(AppUserRepository userRepository, StudentRepository studentRepository,
            PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.studentRepository = studentRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public AuthenticatedUser authenticate(String loginId, String password) {
        String normalizedLogin = loginId == null ? "" : loginId.trim();
        var admin = userRepository.findByUsernameIgnoreCase(normalizedLogin);
        if (admin.isPresent()) {
            if (admin.get().isEnabled() && passwordEncoder.matches(password, admin.get().getPasswordHash())) {
                return new AuthenticatedUser(admin.get().getUsername(), admin.get().getRole(),
                        admin.get().getStudentId(), admin.get().getTeacherId());
            }
            throw new IllegalArgumentException("Invalid login ID or password");
        }

        Long studentId = parseStudentId(normalizedLogin);
        if (studentId != null) {
            Student student = studentRepository.findByStudentCodeIgnoreCase(normalizedLogin)
                    .orElseGet(() -> studentRepository.findById(studentId).orElse(null));
            if (student != null && dobMatches(student.getDob(), password)) {
                String displayId = student.getStudentCode() == null || student.getStudentCode().isBlank()
                        ? formatStudentId(student.getId()) : student.getStudentCode();
                return new AuthenticatedUser(displayId, UserRole.STUDENT, student.getId());
            }
        }
        throw new IllegalArgumentException("Invalid login ID or password");
    }

    public static String formatStudentId(Long id) {
        return String.format(Locale.ROOT, "STU%04d", id);
    }

    public void changeStudentPassword(Long studentId, String currentPassword, String newPassword) {
        if (newPassword == null || newPassword.length() < 8) {
            throw new IllegalArgumentException("New password must contain at least 8 characters");
        }
        String loginId = formatStudentId(studentId);
        AuthenticatedUser authenticated = authenticate(loginId, currentPassword);
        if (!studentId.equals(authenticated.studentId())) {
            throw new IllegalArgumentException("Current password is incorrect");
        }
        var user = userRepository.findByStudentId(studentId).orElseGet(() -> {
            com.example.studentmanagement.model.AppUser created = new com.example.studentmanagement.model.AppUser();
            created.setUsername(loginId);
            created.setRole(UserRole.STUDENT);
            created.setStudentId(studentId);
            return created;
        });
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        userRepository.save(user);
    }

    private Long parseStudentId(String loginId) {
        String digits = loginId.toUpperCase(Locale.ROOT).replaceFirst("^(STU|SIMT)", "");
        if (!digits.matches("\\d+")) return null;
        try {
            return Long.valueOf(digits);
        } catch (NumberFormatException exception) {
            return null;
        }
    }

    private boolean dobMatches(String storedDob, String suppliedPassword) {
        if (storedDob == null || suppliedPassword == null) return false;
        try {
            LocalDate stored = parseDate(storedDob.trim());
            LocalDate supplied = parseDate(suppliedPassword.trim());
            return stored.equals(supplied);
        } catch (DateTimeParseException exception) {
            return false;
        }
    }

    private LocalDate parseDate(String value) {
        return value.contains("-") && value.indexOf('-') == 2
                ? LocalDate.parse(value, DISPLAY_DOB)
                : LocalDate.parse(value);
    }
}
