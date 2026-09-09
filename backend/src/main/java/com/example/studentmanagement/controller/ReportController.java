package com.example.studentmanagement.controller;

import com.example.studentmanagement.model.Enquiry;
import com.example.studentmanagement.model.Payment;
import com.example.studentmanagement.model.Student;
import com.example.studentmanagement.repository.EnquiryRepository;
import com.example.studentmanagement.repository.PaymentRepository;
import com.example.studentmanagement.repository.StudentRepository;
import com.example.studentmanagement.repository.TeacherRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/reports")
public class ReportController {
    @Autowired
    private StudentRepository studentRepository;
    @Autowired
    private PaymentRepository paymentRepository;
    @Autowired
    private EnquiryRepository enquiryRepository;
    @Autowired
    private TeacherRepository teacherRepository;

    @GetMapping("/operational-summary")
    public Map<String, Object> getOperationalSummary() {
        List<Payment> payments = paymentRepository.findAll();
        List<Student> students = studentRepository.findAll();
        List<Enquiry> enquiries = enquiryRepository.findAll();
        java.time.LocalDate today = java.time.LocalDate.now();
        double dailyCollection = payments.stream().filter(p -> p.getPaymentDate() != null && p.getPaymentDate().toLocalDate().equals(today))
                .map(Payment::getAmount).filter(Objects::nonNull).mapToDouble(Double::doubleValue).sum();
        double monthlyCollection = payments.stream().filter(p -> p.getPaymentDate() != null && YearMonth.from(p.getPaymentDate()).equals(YearMonth.now()))
                .map(Payment::getAmount).filter(Objects::nonNull).mapToDouble(Double::doubleValue).sum();
        Map<String, Double> aging = new LinkedHashMap<>();
        aging.put("0-30 days", 0d); aging.put("31-60 days", 0d); aging.put("61-90 days", 0d); aging.put("90+ days", 0d);
        for (Student student : students) {
            if (student.getRemainingAmount() == null || student.getRemainingAmount().signum() <= 0 || student.getAdmissionDate() == null) continue;
            long days = java.time.temporal.ChronoUnit.DAYS.between(student.getAdmissionDate(), today);
            String band = days <= 30 ? "0-30 days" : days <= 60 ? "31-60 days" : days <= 90 ? "61-90 days" : "90+ days";
            aging.put(band, aging.get(band) + student.getRemainingAmount().doubleValue());
        }
        Map<String, Long> admissionsByCourse = students.stream().filter(s -> s.getCourses() != null && !s.getCourses().isBlank())
                .collect(Collectors.groupingBy(Student::getCourses, LinkedHashMap::new, Collectors.counting()));
        long converted = enquiries.stream().filter(Enquiry::isConvertedToStudent).count();
        List<Map<String, Object>> teacherPerformance = teacherRepository.findAll().stream().map(teacher -> {
            long assigned = students.stream().filter(s -> s.getTeacher() != null && Objects.equals(s.getTeacher().getId(), teacher.getId())).count();
            long completed = students.stream().filter(s -> s.getTeacher() != null && Objects.equals(s.getTeacher().getId(), teacher.getId()) && Boolean.TRUE.equals(s.getCompleted())).count();
            return Map.<String, Object>of("teacher", teacher.getName(), "assignedStudents", assigned, "completedStudents", completed);
        }).collect(Collectors.toList());
        return Map.of("dailyCollection", dailyCollection, "monthlyCollection", monthlyCollection, "feeAging", aging,
                "admissionsByCourse", admissionsByCourse, "enquiryConversion", Map.of("total", enquiries.size(), "converted", converted,
                "rate", enquiries.isEmpty() ? 0d : Math.round(converted * 10000d / enquiries.size()) / 100d), "teacherPerformance", teacherPerformance);
    }

    // 1. Monthly Student Admissions (by id, fallback: not perfect if no createdAt)
    @GetMapping("/monthly-student-admissions")
    public List<Map<String, Object>> getMonthlyStudentAdmissions() {
        List<Student> students = studentRepository.findAll();
        Map<YearMonth, Long> monthlyCounts = students.stream()
                .filter(s -> s.getAdmissionDate() != null)
                .collect(Collectors.groupingBy(
                        s -> YearMonth.from(s.getAdmissionDate()),
                        Collectors.counting()));
        // Get last 12 months
        List<YearMonth> last12Months = new ArrayList<>();
        YearMonth now = YearMonth.now();
        for (int i = 11; i >= 0; i--) {
            last12Months.add(now.minusMonths(i));
        }
        List<Map<String, Object>> result = new ArrayList<>();
        for (YearMonth ym : last12Months) {
            Map<String, Object> row = new HashMap<>();
            row.put("month", ym.toString());
            row.put("count", monthlyCounts.getOrDefault(ym, 0L));
            result.add(row);
        }
        return result;
    }

    // 2. Monthly Payments Collected
    @GetMapping("/monthly-payments")
    public List<Map<String, Object>> getMonthlyPayments() {
        List<Payment> payments = paymentRepository.findAll();
        Map<YearMonth, Double> monthlyTotals = payments.stream()
                .filter(p -> p.getPaymentDate() != null)
                .collect(Collectors.groupingBy(
                        p -> YearMonth.from(p.getPaymentDate().toLocalDate()),
                        Collectors.summingDouble(Payment::getAmount)));
        // Get last 12 months
        List<YearMonth> last12Months = new ArrayList<>();
        YearMonth now = YearMonth.now();
        for (int i = 11; i >= 0; i--) {
            last12Months.add(now.minusMonths(i));
        }
        List<Map<String, Object>> result = new ArrayList<>();
        for (YearMonth ym : last12Months) {
            Map<String, Object> row = new HashMap<>();
            row.put("month", ym.toString());
            row.put("totalPayments", monthlyTotals.getOrDefault(ym, 0.0));
            result.add(row);
        }
        return result;
    }

    // 3. Pending Fees
    @GetMapping("/pending-fees")
    public List<Map<String, Object>> getPendingFees() {
        List<Student> students = studentRepository.findAll();
        List<Map<String, Object>> result = new ArrayList<>();
        for (Student s : students) {
            if (s.getRemainingAmount() != null && s.getRemainingAmount().compareTo(BigDecimal.ZERO) > 0) {
                Map<String, Object> row = new HashMap<>();
                row.put("studentName", s.getName());
                row.put("course", s.getCourses());
                row.put("pendingAmount", s.getRemainingAmount());
                row.put("admissionDate", s.getAdmissionDate());
                result.add(row);
            }
        }
        return result;
    }

    // 3.1. Pending Fees by Month
    @GetMapping("/pending-fees-by-month")
    public List<Map<String, Object>> getPendingFeesByMonth(String month) {
        if (month == null || month.isEmpty()) {
            return getPendingFees();
        }

        YearMonth yearMonth = YearMonth.parse(month);
        List<Student> students = studentRepository.findAll();
        List<Map<String, Object>> result = new ArrayList<>();

        for (Student s : students) {
            if (s.getRemainingAmount() != null && s.getRemainingAmount().compareTo(BigDecimal.ZERO) > 0) {
                // Check if student was admitted in the specified month
                if (s.getAdmissionDate() != null && YearMonth.from(s.getAdmissionDate()).equals(yearMonth)) {
                    Map<String, Object> row = new HashMap<>();
                    row.put("studentName", s.getName());
                    row.put("course", s.getCourses());
                    row.put("pendingAmount", s.getRemainingAmount());
                    row.put("admissionDate", s.getAdmissionDate());
                    result.add(row);
                }
            }
        }
        return result;
    }

    // 4. Monthly Enquiry Summary
    @GetMapping("/monthly-enquiries")
    public List<Map<String, Object>> getMonthlyEnquiries() {
        List<Enquiry> enquiries = enquiryRepository.findAll();
        Map<YearMonth, Long> monthlyCounts = enquiries.stream()
                .filter(e -> e.getDateOfEnquiry() != null)
                .collect(Collectors.groupingBy(
                        e -> YearMonth.from(e.getDateOfEnquiry()),
                        Collectors.counting()));
        // Get last 12 months
        List<YearMonth> last12Months = new ArrayList<>();
        YearMonth now = YearMonth.now();
        for (int i = 11; i >= 0; i--) {
            last12Months.add(now.minusMonths(i));
        }
        List<Map<String, Object>> result = new ArrayList<>();
        for (YearMonth ym : last12Months) {
            Map<String, Object> row = new HashMap<>();
            row.put("month", ym.toString());
            row.put("totalEnquiries", monthlyCounts.getOrDefault(ym, 0L));
            result.add(row);
        }
        return result;
    }

    // 5. List students added in a given month with details
    @GetMapping("/students-by-month")
    public List<Map<String, Object>> getStudentsByMonth(String month) {
        // month format: YYYY-MM
        YearMonth yearMonth = YearMonth.parse(month);
        List<Student> students = studentRepository.findAll();
        return students.stream()
                .filter(s -> s.getAdmissionDate() != null && YearMonth.from(s.getAdmissionDate()).equals(yearMonth))
                .map(s -> {
                    Map<String, Object> map = new HashMap<>();
                    map.put("name", s.getName());
                    map.put("fatherName", s.getFatherName());
                    map.put("courses", s.getCourses());
                    return map;
                })
                .collect(Collectors.toList());
    }

    // 6. Receipt Lookup - Find student details by receipt number
    @GetMapping("/receipt-lookup")
    public Map<String, Object> lookupReceipt(@RequestParam String receiptNumber) {
        Map<String, Object> response = new HashMap<>();

        if (receiptNumber == null || receiptNumber.trim().isEmpty()) {
            response.put("found", false);
            response.put("error", "Receipt number is required");
            return response;
        }

        // Find payment by receipt number
        Optional<Payment> paymentOpt = paymentRepository.findAll().stream()
                .filter(p -> receiptNumber.trim().equalsIgnoreCase(p.getReceiptNumber()))
                .findFirst();

        if (!paymentOpt.isPresent()) {
            response.put("found", false);
            response.put("receiptNumber", receiptNumber.trim());
            return response;
        }

        Payment payment = paymentOpt.get();
        Student student = payment.getStudent();

        if (student == null) {
            response.put("found", false);
            response.put("error", "Student information not found for this receipt");
            return response;
        }

        // Build receipt details
        Map<String, Object> receiptDetails = new HashMap<>();
        receiptDetails.put("receiptNumber", payment.getReceiptNumber());
        receiptDetails.put("amount", payment.getAmount());
        receiptDetails.put("paymentDate", payment.getPaymentDate());
        receiptDetails.put("paymentMethod", payment.getPaymentMethod());
        receiptDetails.put("description", payment.getDescription());
        receiptDetails.put("status", payment.getStatus());

        // Build student details
        Map<String, Object> studentDetails = new HashMap<>();
        studentDetails.put("id", student.getId());
        studentDetails.put("name", student.getName());
        studentDetails.put("fatherName", student.getFatherName());
        studentDetails.put("contactNumber", student.getPhoneNumber());
        studentDetails.put("email", student.getEmail());
        studentDetails.put("courses", student.getCourses());
        studentDetails.put("admissionDate", student.getAdmissionDate());
        studentDetails.put("totalCourseFee", student.getTotalCourseFee());
        studentDetails.put("remainingAmount", student.getRemainingAmount());

        response.put("found", true);
        response.put("receipt", receiptDetails);
        response.put("student", studentDetails);

        return response;
    }

    // 7. Total Students Count
    @GetMapping("/total-students")
    public Map<String, Object> getTotalStudents() {
        Map<String, Object> response = new HashMap<>();
        long total = studentRepository.count();
        response.put("total", total);
        return response;
    }

    // 8. Total Revenue
    @GetMapping("/total-revenue")
    public Map<String, Object> getTotalRevenue() {
        Map<String, Object> response = new HashMap<>();
        List<Payment> payments = paymentRepository.findAll();
        double total = payments.stream()
                .mapToDouble(Payment::getAmount)
                .sum();
        response.put("total", total);
        return response;
    }

    // 9. Total Pending Amount
    @GetMapping("/total-pending")
    public Map<String, Object> getTotalPending() {
        Map<String, Object> response = new HashMap<>();
        List<Student> students = studentRepository.findAll();
        double total = students.stream()
                .filter(s -> s.getRemainingAmount() != null)
                .mapToDouble(s -> s.getRemainingAmount().doubleValue())
                .sum();
        response.put("total", total);
        return response;
    }

    // 10. All Students Details - Complete student information
    @GetMapping("/all-students")
    public List<Map<String, Object>> getAllStudentsDetails() {
        List<Student> students = studentRepository.findAll();
        List<Map<String, Object>> result = new ArrayList<>();
        
        for (Student s : students) {
            Map<String, Object> studentMap = new HashMap<>();
            studentMap.put("id", s.getId());
            studentMap.put("name", s.getName());
            studentMap.put("fatherName", s.getFatherName());
            studentMap.put("motherName", s.getMotherName());
            studentMap.put("dob", s.getDob());
            studentMap.put("email", s.getEmail());
            studentMap.put("phoneNumber", s.getPhoneNumber());
            studentMap.put("address", s.getAddress());
            studentMap.put("courses", s.getCourses());
            studentMap.put("courseDuration", s.getCourseDuration());
            studentMap.put("totalCourseFee", s.getTotalCourseFee());
            studentMap.put("paidAmount", s.getPaidAmount());
            studentMap.put("remainingAmount", s.getRemainingAmount());
            studentMap.put("admissionDate", s.getAdmissionDate());
            studentMap.put("timingStartTime", s.getTimingStartTime());
            studentMap.put("timingEndTime", s.getTimingEndTime());
            result.add(studentMap);
        }
        
        return result;
    }
}
