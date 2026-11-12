package com.example.studentmanagement.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.example.studentmanagement.security.AuthenticatedUser;
import com.example.studentmanagement.service.IdCardApplicationService;

@RestController
@RequestMapping("/api/student/me/id-card-application")
public class StudentIdCardApplicationController {
    private final IdCardApplicationService applicationService;

    public StudentIdCardApplicationController(IdCardApplicationService applicationService) {
        this.applicationService = applicationService;
    }

    @GetMapping
    public IdCardApplicationService.StudentApplication getApplication(
            @AuthenticationPrincipal AuthenticatedUser user) {
        return applicationService.getStudentApplication(requireStudentId(user));
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<IdCardApplicationService.StudentApplication> submit(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam("name") String name,
            @RequestParam("fathersName") String fathersName,
            @RequestParam("dateOfBirth") String dateOfBirth,
            @RequestParam("phoneNumber") String phoneNumber,
            @RequestParam("address") String address,
            @RequestParam("batchTime") String batchTime,
            @RequestParam("photo") MultipartFile photo) {
        return ResponseEntity.status(HttpStatus.CREATED).body(applicationService.submit(requireStudentId(user),
                name, fathersName, dateOfBirth, phoneNumber, address, batchTime, photo));
    }

    private static Long requireStudentId(AuthenticatedUser user) {
        if (user == null || user.studentId() == null) {
            throw new org.springframework.web.server.ResponseStatusException(HttpStatus.FORBIDDEN,
                    "An authenticated student account is required.");
        }
        return user.studentId();
    }
}
