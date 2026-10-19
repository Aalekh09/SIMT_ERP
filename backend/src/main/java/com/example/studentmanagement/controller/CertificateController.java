package com.example.studentmanagement.controller;

import com.example.studentmanagement.model.Certificate;
import com.example.studentmanagement.service.CertificateService;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/certificates")
@CrossOrigin(origins = "*")
public class CertificateController {

    @Autowired
    private CertificateService certificateService;

    @GetMapping(params = "!page")
    public ResponseEntity<List<Certificate>> getAllCertificates() {
        List<Certificate> certificates = certificateService.getAllCertificates();
        return ResponseEntity.ok(certificates);
    }

    @GetMapping(params = "page")
    public ResponseEntity<org.springframework.data.domain.Page<Certificate>> getCertificatePage(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(defaultValue = "") String search,
            @RequestParam(defaultValue = "") String status) {
        return ResponseEntity.ok(certificateService.getCertificatePage(page, size, search, status));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Certificate> getCertificateById(@PathVariable Long id) {
        return certificateService.getCertificateById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/{id}/photo")
    public ResponseEntity<String> getCertificatePhoto(@PathVariable Long id) {
        return certificateService.getCertificateById(id)
                .map(Certificate::getPhotoData)
                .filter(photoData -> photoData != null && !photoData.isBlank())
                .map(photoData -> ResponseEntity.ok()
                        .contentType(MediaType.TEXT_PLAIN)
                        .body(photoData))
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/verify/{id}")
    public ResponseEntity<java.util.Map<String, Object>> verifyCertificate(@PathVariable Long id) {
        return certificateService.getCertificateById(id).map(certificate -> {
            java.util.Map<String, Object> payload = new java.util.LinkedHashMap<>();
            payload.put("verified", true); payload.put("certificateId", "CERT-" + certificate.getId());
            payload.put("studentName", certificate.getStudentName() == null ? "" : certificate.getStudentName());
            payload.put("course", certificate.getType() == null ? "" : certificate.getType());
            payload.put("issueDate", certificate.getIssueDate() == null ? "" : certificate.getIssueDate().toString());
            payload.put("status", certificate.getStatus() == null ? "" : certificate.getStatus());
            return ResponseEntity.ok(payload);
        }).orElseGet(() -> {
            java.util.Map<String, Object> payload = new java.util.LinkedHashMap<>();
            payload.put("verified", false); payload.put("message", "Certificate not found");
            return ResponseEntity.status(org.springframework.http.HttpStatus.NOT_FOUND).body(payload);
        });
    }

    @PostMapping
    public ResponseEntity<?> createCertificate(@RequestBody Certificate certificate) {
        try {
            System.out.println("Received certificate data: " + certificate.getType());
            System.out.println("Registration number: " + certificate.getRegistrationNumber());
            System.out.println("Status: " + certificate.getStatus());
            System.out.println("Student: " + (certificate.getStudent() != null ? certificate.getStudent().getId() : "null"));
            Certificate createdCertificate = certificateService.createCertificate(certificate);
            return ResponseEntity.ok(createdCertificate);
        } catch (Exception e) {
            System.err.println("Error creating certificate: " + e.getMessage());
            e.printStackTrace();
            return ResponseEntity.status(500)
                    .body("Error creating certificate: " + e.getMessage());
        }
    }

    @PutMapping("/{id}")
    public ResponseEntity<Certificate> updateCertificate(@PathVariable Long id, @RequestBody Certificate certificate) {
        Certificate updatedCertificate = certificateService.updateCertificate(id, certificate);
        if (updatedCertificate != null) {
            return ResponseEntity.ok(updatedCertificate);
        }
        return ResponseEntity.notFound().build();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteCertificate(@PathVariable Long id) {
        certificateService.deleteCertificate(id);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/student/{studentId}")
    public ResponseEntity<List<Certificate>> getCertificatesByStudentId(@PathVariable Long studentId) {
        List<Certificate> certificates = certificateService.getCertificatesByStudentId(studentId);
        return ResponseEntity.ok(certificates);
    }

    @PostMapping("/{id}/upload-pdf")
    public ResponseEntity<?> uploadCertificatePDF(@PathVariable Long id, @RequestParam("pdf") MultipartFile pdfFile) {
        try {
            if (pdfFile.isEmpty()) {
                return ResponseEntity.badRequest().body("PDF file is empty");
            }

            // Create certificates directory if it doesn't exist
            String uploadDir = "frontend/uploads/certificates/";
            File directory = new File(uploadDir);
            if (!directory.exists()) {
                directory.mkdirs();
                System.out.println("Created directory: " + directory.getAbsolutePath());
            }

            // Generate unique filename
            String originalFilename = pdfFile.getOriginalFilename();
            String fileExtension = ".pdf";
            if (originalFilename != null && originalFilename.toLowerCase().endsWith(".pdf")) {
                fileExtension = ".pdf";
            }
            String uniqueFilename = "certificate_" + id + "_" + UUID.randomUUID().toString() + fileExtension;
            
            // Save file
            Path filePath = Paths.get(uploadDir + uniqueFilename);
            Files.write(filePath, pdfFile.getBytes());
            
            System.out.println("PDF saved successfully: " + filePath.toAbsolutePath());
            
            // Update certificate with PDF file path
            Certificate certificate = certificateService.getCertificateById(id)
                    .orElseThrow(() -> new RuntimeException("Certificate not found"));
            certificate.setPdfFilePath(uniqueFilename);
            certificateService.updateCertificate(id, certificate);
            
            return ResponseEntity.ok().body("PDF uploaded successfully: " + uniqueFilename);
        } catch (Exception e) {
            System.err.println("Error uploading PDF: " + e.getMessage());
            e.printStackTrace();
            return ResponseEntity.status(500)
                    .body("Error uploading PDF: " + e.getMessage());
        }
    }

    @GetMapping("/{id}/pdf")
    public ResponseEntity<Resource> downloadCertificatePDF(@PathVariable Long id) {
        try {
            Certificate certificate = certificateService.getCertificateById(id)
                    .orElseThrow(() -> new RuntimeException("Certificate not found"));
            
            if (certificate.getPdfFilePath() == null || certificate.getPdfFilePath().isEmpty()) {
                return ResponseEntity.notFound().build();
            }
            
            String uploadDir = "frontend/uploads/certificates/";
            Path filePath = Paths.get(uploadDir + certificate.getPdfFilePath());
            File file = filePath.toFile();
            
            if (!file.exists()) {
                return ResponseEntity.notFound().build();
            }
            
            Resource resource = new FileSystemResource(file);
            
            return ResponseEntity.ok()
                    .contentType(MediaType.APPLICATION_PDF)
                    .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + certificate.getPdfFilePath() + "\"")
                    .body(resource);
        } catch (Exception e) {
            System.err.println("Error downloading PDF: " + e.getMessage());
            e.printStackTrace();
            return ResponseEntity.status(500).build();
        }
    }
}
