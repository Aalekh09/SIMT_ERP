package com.example.studentmanagement.service;

import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.example.studentmanagement.model.CertificateApplication;
import com.example.studentmanagement.model.Student;
import com.example.studentmanagement.repository.CertificateApplicationRepository;
import com.example.studentmanagement.repository.CertificateRepository;

@Service
public class CertificateApplicationService {
    private static final long MAX_PHOTO_BYTES = 2L * 1024 * 1024;
    private static final long MAX_MARKSHEET_BYTES = 4L * 1024 * 1024;
    private static final List<String> PHOTO_TYPES = List.of("image/jpeg", "image/png");
    private static final List<String> MARKSHEET_TYPES = List.of("application/pdf", "image/jpeg", "image/png");

    private final CertificateApplicationRepository applicationRepository;
    private final CertificateRepository certificateRepository;

    public CertificateApplicationService(CertificateApplicationRepository applicationRepository,
            CertificateRepository certificateRepository) {
        this.applicationRepository = applicationRepository;
        this.certificateRepository = certificateRepository;
    }

    public StudentApplicationStatus getStudentStatus(Student student) {
        BigDecimal remaining = student.getRemainingAmount();
        boolean eligible = remaining != null && remaining.compareTo(BigDecimal.ZERO) == 0;
        ApplicationStatus application = applicationRepository.findFirstByStudentIdOrderBySubmittedAtDesc(student.getId())
                .map(item -> new ApplicationStatus(item.getId(), item.getStatus(), item.getSubmittedAt(),
                        item.getGeneratedCertificateId()))
                .orElse(null);
        return new StudentApplicationStatus(eligible, remaining,
                eligible ? "Your course fee balance is zero. You can apply for a certificate."
                        : "Certificate applications are available after your course fee balance is zero.",
                application);
    }

    @Transactional
    public CertificateApplication submit(Student student, String name, String fathersName, String mothersName,
            String dateOfBirth, String phoneNumber, String address, MultipartFile photo, MultipartFile marksheet) {
        BigDecimal remaining = student.getRemainingAmount();
        if (remaining == null || remaining.compareTo(BigDecimal.ZERO) != 0) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Your course fee balance must be zero before applying for a certificate.");
        }
        if (applicationRepository.findFirstByStudentIdAndStatusOrderBySubmittedAtDesc(student.getId(), "PENDING").isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You already have a pending certificate application.");
        }
        requireText(name, "Name");
        requireText(fathersName, "Father's name");
        requireText(mothersName, "Mother's name");
        requireText(dateOfBirth, "Date of birth");
        requireText(phoneNumber, "Phone number");
        requireText(address, "Address");
        try {
            java.time.LocalDate.parse(dateOfBirth.trim());
        } catch (java.time.format.DateTimeParseException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Date of birth must be a valid date.", exception);
        }

        String photoType = validateFile(photo, MAX_PHOTO_BYTES, PHOTO_TYPES, "Photo");
        String marksheetType = validateFile(marksheet, MAX_MARKSHEET_BYTES, MARKSHEET_TYPES, "10th marksheet");

        CertificateApplication application = new CertificateApplication();
        application.setStudent(student);
        application.setStatus("PENDING");
        application.setStudentName(name.trim());
        application.setFathersName(fathersName.trim());
        application.setMothersName(mothersName.trim());
        application.setDateOfBirth(dateOfBirth.trim());
        application.setPhoneNumber(phoneNumber.trim());
        application.setAddress(address.trim());
        application.setPhotoData(dataUrl(photoType, photo));
        application.setMarksheetData(dataUrl(marksheetType, marksheet));
        application.setMarksheetContentType(marksheetType);
        application.setSubmittedAt(LocalDateTime.now());
        return applicationRepository.save(application);
    }

    public List<AdminApplication> getPendingApplications() {
        return applicationRepository.findByStatusOrderBySubmittedAtAsc("PENDING").stream()
                .map(AdminApplication::from).toList();
    }

    public AdminApplication getApplication(Long id) {
        return AdminApplication.from(findApplication(id));
    }

    public ApplicationDocuments getDocuments(Long id) {
        CertificateApplication application = findApplication(id);
        return new ApplicationDocuments(application.getPhotoData(), application.getMarksheetData(),
                application.getMarksheetContentType());
    }

    public String getPhotoData(Long id) {
        return findApplication(id).getPhotoData();
    }

    @Transactional
    public CertificateApplication markGenerated(Long applicationId, Long certificateId) {
        if (certificateId == null || !certificateRepository.existsById(certificateId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Generated certificate was not found.");
        }
        CertificateApplication application = findApplication(applicationId);
        if (!"PENDING".equals(application.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This application is no longer pending.");
        }
        BigDecimal remaining = application.getStudent().getRemainingAmount();
        if (remaining == null || remaining.compareTo(BigDecimal.ZERO) != 0) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "The student's course fee balance must be zero before generating a certificate.");
        }
        application.setStatus("CERTIFICATE_GENERATED");
        application.setGeneratedCertificateId(certificateId);
        return applicationRepository.save(application);
    }

    private CertificateApplication findApplication(Long id) {
        return applicationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Certificate application was not found."));
    }

    private static void requireText(String value, String label) {
        if (value == null || value.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + " is required.");
        }
    }

    private static String validateFile(MultipartFile file, long maxBytes, List<String> allowedTypes, String label) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + " is required.");
        }
        if (file.getSize() > maxBytes) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    label + " exceeds the " + (maxBytes / (1024 * 1024)) + " MB limit.");
        }
        String contentType = file.getContentType();
        if (contentType == null || !allowedTypes.contains(contentType.toLowerCase(java.util.Locale.ROOT))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    label + " must be " + String.join(", ", allowedTypes) + ".");
        }
        return contentType.toLowerCase(java.util.Locale.ROOT);
    }

    private static String dataUrl(String contentType, MultipartFile file) {
        try {
            return "data:" + contentType + ";base64," + Base64.getEncoder().encodeToString(file.getBytes());
        } catch (IOException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unable to read the uploaded document.", exception);
        }
    }

    public record ApplicationStatus(Long id, String status, LocalDateTime submittedAt, Long generatedCertificateId) {}
    public record StudentApplicationStatus(boolean eligible, BigDecimal remainingAmount, String message,
            ApplicationStatus application) {}
    public record AdminApplication(Long id, Long studentId, String studentCode, String course, String courseDuration,
            BigDecimal remainingAmount, String status,
            String name, String fathersName, String mothersName, String dateOfBirth, String phoneNumber,
            String address, LocalDateTime submittedAt) {
        static AdminApplication from(CertificateApplication application) {
            Student student = application.getStudent();
            return new AdminApplication(application.getId(), student.getId(), student.getStudentCode(),
                    student.getCourses(), student.getCourseDuration(), student.getRemainingAmount(),
                    application.getStatus(), application.getStudentName(),
                    application.getFathersName(), application.getMothersName(), application.getDateOfBirth(),
                    application.getPhoneNumber(), application.getAddress(), application.getSubmittedAt());
        }
    }
    public record ApplicationDocuments(String photoData, String marksheetData, String marksheetContentType) {}
}
