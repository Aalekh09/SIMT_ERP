package com.example.studentmanagement.controller;

import java.util.List;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.studentmanagement.service.IdCardApplicationService;
import com.example.studentmanagement.service.IdCardApplicationService.AdminApplication;
import com.example.studentmanagement.service.IdCardApplicationService.PhotoAsset;

@RestController
@RequestMapping("/api/admin/id-card-applications")
public class IdCardApplicationAdminController {
    private final IdCardApplicationService applicationService;

    public IdCardApplicationAdminController(IdCardApplicationService applicationService) {
        this.applicationService = applicationService;
    }

    @GetMapping
    public List<AdminApplication> getApplications() {
        return applicationService.getApplications();
    }

    @GetMapping("/{id}")
    public AdminApplication getApplication(@PathVariable Long id) {
        return applicationService.getApplication(id);
    }

    @GetMapping("/{id}/photo")
    public ResponseEntity<byte[]> getPhoto(@PathVariable Long id) {
        PhotoAsset photo = applicationService.getPhoto(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(photo.contentType()))
                .body(photo.bytes());
    }

    @PatchMapping("/{id}/status")
    public AdminApplication review(@PathVariable Long id, @RequestBody StatusUpdate request) {
        return applicationService.review(id, request.status());
    }

    public record StatusUpdate(String status) {}
}
