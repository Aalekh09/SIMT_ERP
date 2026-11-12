package com.example.studentmanagement.service;

import java.io.IOException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.Set;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.example.studentmanagement.model.IdCardApplication;
import com.example.studentmanagement.model.Student;
import com.example.studentmanagement.repository.IdCardApplicationRepository;
import com.example.studentmanagement.repository.StudentRepository;

@Service
public class IdCardApplicationService {
    private static final long MAX_PHOTO_BYTES = 2L * 1024 * 1024;
    private static final Set<String> PHOTO_TYPES = Set.of("image/jpeg", "image/png");
    private static final Set<String> REVIEW_STATUSES = Set.of("APPROVED", "REJECTED");

    private final IdCardApplicationRepository applicationRepository;
    private final StudentRepository studentRepository;

    public IdCardApplicationService(IdCardApplicationRepository applicationRepository,
            StudentRepository studentRepository) {
        this.applicationRepository = applicationRepository;
        this.studentRepository = studentRepository;
    }

    public StudentApplication getStudentApplication(Long studentId) {
        return applicationRepository.findFirstByStudentIdOrderBySubmittedAtDesc(studentId)
                .map(StudentApplication::from).orElse(null);
    }

    @Transactional
    public StudentApplication submit(Long studentId, String name, String fathersName, String dateOfBirth,
            String phoneNumber, String address, String batchTime, MultipartFile photo) {
        applicationRepository.findFirstByStudentIdOrderBySubmittedAtDesc(studentId).ifPresent(existing -> {
            if (!"REJECTED".equals(existing.getStatus())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "An ID card application has already been submitted and cannot be resubmitted.");
            }
        });

        requireText(name, "Name", 150);
        requireText(fathersName, "Father's name", 150);
        requireText(phoneNumber, "Contact number", 30);
        requireText(address, "Address", 2000);
        requireText(batchTime, "Batch time", 100);

        LocalDate parsedDate;
        try {
            parsedDate = LocalDate.parse(dateOfBirth == null ? "" : dateOfBirth.trim());
        } catch (DateTimeParseException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Date of birth must be a valid date.", exception);
        }

        String contentType = validatePhoto(photo);
        String photoData;
        try {
            photoData = "data:" + contentType + ";base64," + Base64.getEncoder().encodeToString(photo.getBytes());
        } catch (IOException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unable to read the uploaded photo.", exception);
        }

        Student student = studentRepository.findById(studentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Student was not found."));
        IdCardApplication application = new IdCardApplication();
        application.setStudent(student);
        application.setStatus("PENDING");
        application.setStudentName(name.trim());
        application.setFathersName(fathersName.trim());
        application.setDateOfBirth(parsedDate);
        application.setPhoneNumber(phoneNumber.trim());
        application.setAddress(address.trim());
        application.setBatchTime(batchTime.trim());
        application.setPhotoData(photoData);
        application.setPhotoContentType(contentType);
        application.setSubmittedAt(LocalDateTime.now());
        return StudentApplication.from(applicationRepository.save(application));
    }

    public List<AdminApplication> getApplications() {
        return applicationRepository.findAllByOrderBySubmittedAtDesc().stream()
                .map(AdminApplication::from).toList();
    }

    public AdminApplication getApplication(Long id) {
        return AdminApplication.from(findApplication(id));
    }

    public PhotoAsset getPhoto(Long id) {
        IdCardApplication application = findApplication(id);
        String photoData = application.getPhotoData();
        int separator = photoData.indexOf(',');
        if (separator < 0) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                    "The stored application photo is invalid.");
        }
        try {
            return new PhotoAsset(application.getPhotoContentType(),
                    Base64.getDecoder().decode(photoData.substring(separator + 1)));
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                    "The stored application photo is invalid.", exception);
        }
    }

    @Transactional
    public AdminApplication review(Long id, String requestedStatus) {
        String status = requestedStatus == null ? "" : requestedStatus.trim().toUpperCase(Locale.ROOT);
        if (!REVIEW_STATUSES.contains(status)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Application status must be APPROVED or REJECTED.");
        }
        IdCardApplication application = findApplication(id);
        if (!"PENDING".equals(application.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This application has already been reviewed.");
        }
        application.setStatus(status);
        application.setReviewedAt(LocalDateTime.now());
        return AdminApplication.from(applicationRepository.save(application));
    }

    private IdCardApplication findApplication(Long id) {
        return applicationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "ID card application was not found."));
    }

    private static void requireText(String value, String label, int maxLength) {
        if (value == null || value.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + " is required.");
        }
        if (value.trim().length() > maxLength) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    label + " must be " + maxLength + " characters or fewer.");
        }
    }

    private static String validatePhoto(MultipartFile photo) {
        if (photo == null || photo.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Passport-size photo is required.");
        }
        if (photo.getSize() > MAX_PHOTO_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Photo exceeds the 2 MB limit.");
        }
        String contentType = photo.getContentType();
        if (contentType == null || !PHOTO_TYPES.contains(contentType.toLowerCase(Locale.ROOT))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Photo must be JPEG or PNG.");
        }
        return contentType.toLowerCase(Locale.ROOT);
    }

    public record StudentApplication(Long id, String status, String name, String fathersName, LocalDate dateOfBirth,
            String phoneNumber, String address, String batchTime, LocalDateTime submittedAt,
            LocalDateTime reviewedAt) {
        static StudentApplication from(IdCardApplication application) {
            return new StudentApplication(application.getId(), application.getStatus(), application.getStudentName(),
                    application.getFathersName(), application.getDateOfBirth(), application.getPhoneNumber(),
                    application.getAddress(), application.getBatchTime(), application.getSubmittedAt(),
                    application.getReviewedAt());
        }
    }

    public record AdminApplication(Long id, Long studentId, String studentCode, String course, String status,
            String name, String fathersName, LocalDate dateOfBirth, String phoneNumber, String address,
            String batchTime, LocalDateTime submittedAt, LocalDateTime reviewedAt) {
        static AdminApplication from(IdCardApplication application) {
            Student student = application.getStudent();
            return new AdminApplication(application.getId(), student.getId(), student.getStudentCode(),
                    student.getCourses(), application.getStatus(), application.getStudentName(),
                    application.getFathersName(), application.getDateOfBirth(), application.getPhoneNumber(),
                    application.getAddress(), application.getBatchTime(), application.getSubmittedAt(),
                    application.getReviewedAt());
        }
    }

    public record PhotoAsset(String contentType, byte[] bytes) {}
}
