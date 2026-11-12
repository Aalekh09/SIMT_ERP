package com.example.studentmanagement.controller;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.studentmanagement.model.Student;
import com.example.studentmanagement.model.Teacher;
import com.example.studentmanagement.security.AuthenticatedUser;
import com.example.studentmanagement.service.PaymentService;
import com.example.studentmanagement.service.StudentService;
import com.example.studentmanagement.service.TeacherService;

@RestController
@RequestMapping("/api/teacher/me")
public class TeacherSelfServiceController {
    private final TeacherService teacherService;
    private final StudentService studentService;
    private final PaymentService paymentService;

    public TeacherSelfServiceController(TeacherService teacherService, StudentService studentService,
            PaymentService paymentService) {
        this.teacherService = teacherService;
        this.studentService = studentService;
        this.paymentService = paymentService;
    }

    @GetMapping("/profile")
    public Map<String, Object> profile(@AuthenticationPrincipal AuthenticatedUser user) {
        Teacher teacher = currentTeacher(user);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", teacher.getId());
        result.put("name", teacher.getName());
        result.put("email", teacher.getEmail());
        result.put("subject", teacher.getSubject());
        return result;
    }

    @GetMapping("/students")
    public List<Map<String, Object>> assignedStudents(@AuthenticationPrincipal AuthenticatedUser user) {
        Teacher teacher = currentTeacher(user);
        return studentService.getStudentsByTeacher(teacher).stream()
                .map(TeacherSelfServiceController::studentView)
                .toList();
    }

    @GetMapping("/students/{studentId}/ledger")
    public List<LedgerPaymentView> studentLedger(@AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable Long studentId) {
        Teacher teacher = currentTeacher(user);
        boolean assignedToTeacher = studentService.getStudentsByTeacher(teacher).stream()
                .anyMatch(student -> student.getId().equals(studentId));
        if (!assignedToTeacher) {
            throw new AccessDeniedException("Student is not assigned to this teacher");
        }
        return paymentService.getStudentLedger(studentId).stream()
                .map(LedgerPaymentView::from)
                .toList();
    }

    @PatchMapping("/students/{studentId}/complete")
    public ResponseEntity<Student> completeStudent(@AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable Long studentId, @RequestBody CompletionRequest request) {
        if (!Boolean.TRUE.equals(request.completed())) {
            return ResponseEntity.badRequest().build();
        }
        return ResponseEntity.ok(studentService.completeStudentForTeacher(studentId, currentTeacher(user).getId()));
    }

    private Teacher currentTeacher(AuthenticatedUser user) {
        if (user == null || user.teacherId() == null) {
            throw new AccessDeniedException("Teacher account is not linked to a teacher profile");
        }
        return teacherService.getTeacherById(user.teacherId());
    }

    private static Map<String, Object> studentView(Student student) {
        Map<String, Object> view = new LinkedHashMap<>();
        view.put("id", student.getId());
        view.put("studentCode", student.getStudentCode());
        view.put("name", student.getName());
        view.put("fatherName", student.getFatherName());
        view.put("courses", student.getCourses());
        view.put("email", student.getEmail());
        view.put("phoneNumber", student.getPhoneNumber());
        view.put("admissionDate", student.getAdmissionDate());
        view.put("courseDuration", student.getCourseDuration());
        view.put("timingStartTime", student.getTimingStartTime());
        view.put("timingEndTime", student.getTimingEndTime());
        view.put("totalCourseFee", student.getTotalCourseFee());
        view.put("paidAmount", student.getPaidAmount());
        view.put("remainingAmount", student.getRemainingAmount());
        view.put("completed", student.getCompleted());
        view.put("completionDate", student.getCompletionDate());
        return view;
    }

    public record LedgerPaymentView(Long id, Double amount, String paymentMethod, String receiptNumber,
            java.time.LocalDateTime paymentDate, String status, String description) {
        private static LedgerPaymentView from(com.example.studentmanagement.model.Payment payment) {
            return new LedgerPaymentView(payment.getId(), payment.getAmount(), payment.getPaymentMethod(),
                    payment.getReceiptNumber(), payment.getPaymentDate(), payment.getStatus(),
                    payment.getDescription());
        }
    }

    public record CompletionRequest(Boolean completed) {}
}
