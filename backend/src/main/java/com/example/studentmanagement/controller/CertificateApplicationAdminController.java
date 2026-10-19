package com.example.studentmanagement.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.studentmanagement.service.CertificateApplicationService;

@RestController
@RequestMapping("/api/admin/certificate-applications")
public class CertificateApplicationAdminController {
    private final CertificateApplicationService applicationService;

    public CertificateApplicationAdminController(CertificateApplicationService applicationService) {
        this.applicationService = applicationService;
    }

    @GetMapping
    public List<CertificateApplicationService.AdminApplication> getPendingApplications() {
        return applicationService.getPendingApplications();
    }

    @GetMapping("/{id}")
    public CertificateApplicationService.AdminApplication getApplication(@PathVariable Long id) {
        return applicationService.getApplication(id);
    }

    @GetMapping("/{id}/documents")
    public CertificateApplicationService.ApplicationDocuments getDocuments(@PathVariable Long id) {
        return applicationService.getDocuments(id);
    }

    @GetMapping("/{id}/photo")
    public ResponseEntity<String> getPhoto(@PathVariable Long id) {
        return ResponseEntity.ok()
                .contentType(org.springframework.http.MediaType.TEXT_PLAIN)
                .body(applicationService.getPhotoData(id));
    }

    @PostMapping("/{id}/generated")
    public ResponseEntity<Map<String, String>> markCertificateGenerated(
            @PathVariable Long id, @RequestBody GeneratedCertificate request) {
        applicationService.markGenerated(id, request.certificateId());
        return ResponseEntity.ok(Map.of("status", "CERTIFICATE_GENERATED"));
    }

    public record GeneratedCertificate(Long certificateId) {}
}
