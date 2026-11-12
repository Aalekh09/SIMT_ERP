package com.example.studentmanagement.controller;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.http.ResponseEntity;

import com.example.studentmanagement.model.Payment;
import com.example.studentmanagement.model.Student;
import com.example.studentmanagement.repository.PaymentRepository;
import com.example.studentmanagement.repository.StudentRepository;
import com.example.studentmanagement.repository.CertificateRepository;
import com.example.studentmanagement.repository.AnnouncementRepository;
import com.example.studentmanagement.security.AuthenticatedUser;
import com.example.studentmanagement.security.JwtService;
import com.example.studentmanagement.service.AuthenticationService;
import com.example.studentmanagement.service.CertificateApplicationService;
import com.example.studentmanagement.service.StudentService;
import jakarta.servlet.http.HttpServletRequest;

@RestController
@RequestMapping("/api/student/me")
public class StudentPanelController {
    private final StudentRepository studentRepository;
    private final PaymentRepository paymentRepository;
    private final CertificateRepository certificateRepository;
    private final AnnouncementRepository announcementRepository;
    private final AuthenticationService authenticationService;
    private final JwtService jwtService;
    private final CertificateApplicationService certificateApplicationService;
    private final StudentService studentService;

    public StudentPanelController(StudentRepository studentRepository, PaymentRepository paymentRepository,
            CertificateRepository certificateRepository, AnnouncementRepository announcementRepository,
            AuthenticationService authenticationService, JwtService jwtService,
            CertificateApplicationService certificateApplicationService, StudentService studentService) {
        this.studentRepository = studentRepository;
        this.paymentRepository = paymentRepository;
        this.certificateRepository = certificateRepository;
        this.announcementRepository = announcementRepository;
        this.authenticationService = authenticationService;
        this.jwtService = jwtService;
        this.certificateApplicationService = certificateApplicationService;
        this.studentService = studentService;
    }

    @GetMapping("/profile")
    public Map<String, Object> profile(@AuthenticationPrincipal AuthenticatedUser user) {
        return profileOf(currentStudent(user));
    }

    @GetMapping("/fees")
    public Map<String, Object> fees(@AuthenticationPrincipal AuthenticatedUser user) {
        Student student = currentStudent(user);
        List<PaymentView> history = paymentRepository.findByStudentIdOrderByPaymentDateDesc(student.getId())
                .stream().map(PaymentView::from).toList();
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("course", student.getCourses());
        result.put("totalFee", student.getTotalCourseFee());
        result.put("paidAmount", student.getPaidAmount());
        result.put("pendingAmount", student.getRemainingAmount());
        result.put("paymentHistory", history);
        return result;
    }

    @GetMapping("/id-card")
    public Map<String, Object> idCard(@AuthenticationPrincipal AuthenticatedUser user) {
        Student student = currentStudent(user);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("studentId", displayStudentId(student));
        result.put("name", student.getName());
        result.put("course", student.getCourses());
        result.put("courseDuration", student.getCourseDuration());
        result.put("admissionDate", student.getAdmissionDate());
        result.put("photo", student.getPhoto());
        result.put("timingStartTime", student.getTimingStartTime());
        result.put("timingEndTime", student.getTimingEndTime());
        return result;
    }

    @GetMapping("/certificates")
    public Map<String, Object> certificates(@AuthenticationPrincipal AuthenticatedUser user) {
        Student student = studentService.refreshCompletionStatus(currentStudent(user).getId());
        String studentCode = displayStudentId(student);
        Map<Long, com.example.studentmanagement.model.Certificate> unique = new LinkedHashMap<>();
        certificateRepository.findByStudent(student).forEach(item -> unique.put(item.getId(), item));
        certificateRepository.findByRegistrationNumber(studentCode).forEach(item -> unique.put(item.getId(), item));
        certificateRepository.findByRollNumber(studentCode).forEach(item -> unique.put(item.getId(), item));
        List<CertificateView> items = unique.values().stream().map(CertificateView::from).toList();
        return Map.of("courseCompleted", Boolean.TRUE.equals(student.getCompleted()), "certificates", items);
    }

    @GetMapping("/certificate-application")
    public CertificateApplicationService.StudentApplicationStatus certificateApplicationStatus(
            @AuthenticationPrincipal AuthenticatedUser user) {
        return certificateApplicationService.getStudentStatus(currentStudent(user));
    }

    @PostMapping(value = "/certificate-application", consumes = org.springframework.http.MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<CertificateApplicationService.StudentApplicationStatus> submitCertificateApplication(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam("name") String name,
            @RequestParam("fathersName") String fathersName,
            @RequestParam("mothersName") String mothersName,
            @RequestParam("dateOfBirth") String dateOfBirth,
            @RequestParam("phoneNumber") String phoneNumber,
            @RequestParam("address") String address,
            @RequestParam("photo") MultipartFile photo,
            @RequestParam("marksheet") MultipartFile marksheet) {
        certificateApplicationService.submit(currentStudent(user), name, fathersName, mothersName,
                dateOfBirth, phoneNumber, address, photo, marksheet);
        return ResponseEntity.status(org.springframework.http.HttpStatus.CREATED)
                .body(certificateApplicationService.getStudentStatus(currentStudent(user)));
    }

    @GetMapping("/announcements")
    public List<com.example.studentmanagement.model.Announcement> announcements() {
        return announcementRepository.findByActiveTrueOrderByPublishedAtDesc();
    }

    @GetMapping("/reminders")
    public List<Map<String, Object>> reminders(@AuthenticationPrincipal AuthenticatedUser user) {
        Student student = currentStudent(user);
        if (student.getRemainingAmount() == null || student.getRemainingAmount().signum() <= 0) return List.of();
        return List.of(Map.of("type", "FEE_DUE", "title", "Fee payment pending",
                "message", "Your pending course fee is " + student.getRemainingAmount(),
                "amount", student.getRemainingAmount()));
    }

    @GetMapping("/receipts/{paymentId}")
    public PaymentView receipt(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long paymentId) {
        Payment payment = paymentRepository.findById(paymentId).orElseThrow();
        if (!payment.getStudent().getId().equals(currentStudent(user).getId())) {
            throw new org.springframework.security.access.AccessDeniedException("Receipt does not belong to this student");
        }
        return PaymentView.from(payment);
    }

    @PostMapping("/security/change-password")
    public ResponseEntity<Map<String, String>> changePassword(@AuthenticationPrincipal AuthenticatedUser user,
            @RequestBody PasswordChange request) {
        try {
            authenticationService.changeStudentPassword(user.studentId(), request.currentPassword(), request.newPassword());
            return ResponseEntity.ok(Map.of("message", "Password changed successfully"));
        } catch (IllegalArgumentException exception) {
            return ResponseEntity.badRequest().body(Map.of("message", exception.getMessage()));
        }
    }

    @GetMapping("/security/sessions")
    public List<SessionView> sessions(HttpServletRequest request) {
        String token = request.getHeader("Authorization").substring(7);
        var metadata = jwtService.metadata(token);
        return List.of(new SessionView("Current session", request.getHeader("User-Agent"),
                metadata.issuedAt(), metadata.expiresAt(), true));
    }

    private String displayStudentId(Student student) {
        return student.getStudentCode() == null || student.getStudentCode().isBlank()
                ? AuthenticationService.formatStudentId(student.getId()) : student.getStudentCode();
    }

    private Student currentStudent(AuthenticatedUser user) {
        if (user == null || user.studentId() == null) {
            throw new IllegalStateException("Authenticated student was not found");
        }
        return studentRepository.findById(user.studentId())
                .orElseThrow(() -> new IllegalStateException("Student record no longer exists"));
    }

    private Map<String, Object> profileOf(Student student) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("studentId", displayStudentId(student));
        result.put("name", student.getName());
        result.put("dob", student.getDob());
        result.put("fatherName", student.getFatherName());
        result.put("motherName", student.getMotherName());
        result.put("course", student.getCourses());
        result.put("courseDuration", student.getCourseDuration());
        result.put("email", student.getEmail());
        result.put("phoneNumber", student.getPhoneNumber());
        result.put("photo", student.getPhoto());
        result.put("address", student.getAddress());
        result.put("admissionDate", student.getAdmissionDate());
        result.put("completed", student.getCompleted());
        return result;
    }

    public record PaymentView(Long id, Double amount, String paymentMethod, String receiptNumber,
            java.time.LocalDateTime paymentDate, String status, String description) {
        static PaymentView from(Payment payment) {
            return new PaymentView(payment.getId(), payment.getAmount(), payment.getPaymentMethod(),
                    payment.getReceiptNumber(), payment.getPaymentDate(), payment.getStatus(),
                    payment.getDescription());
        }
    }

    public record CertificateView(Long id, String type, java.time.LocalDate issueDate, String status,
            String grade, String performance, boolean pdfAvailable) {
        static CertificateView from(com.example.studentmanagement.model.Certificate item) {
            return new CertificateView(item.getId(), item.getType(), item.getIssueDate(), item.getStatus(),
                    item.getGrade(), item.getPerformance(), item.getPdfFilePath() != null);
        }
    }
    public record PasswordChange(String currentPassword, String newPassword) {}
    public record SessionView(String name, String device, java.time.Instant issuedAt,
            java.time.Instant expiresAt, boolean current) {}
}
