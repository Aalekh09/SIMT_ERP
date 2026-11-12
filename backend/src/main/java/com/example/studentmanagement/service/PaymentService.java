package com.example.studentmanagement.service;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.math.BigDecimal;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.studentmanagement.model.Payment;
import com.example.studentmanagement.repository.PaymentRepository;
import com.example.studentmanagement.repository.StudentRepository;

@Service
public class PaymentService {
    
    @Autowired
    private PaymentRepository paymentRepository;
    
    @Autowired
    private StudentRepository studentRepository;
    @Autowired
    private ActivityService activityService;

    @Transactional
    public Payment createPayment(Payment payment) {
        if (payment.getStudent() == null || payment.getStudent().getId() == null) {
            throw new IllegalArgumentException("A student is required");
        }
        var student = studentRepository.findById(payment.getStudent().getId())
                .orElseThrow(() -> new IllegalArgumentException("Student not found"));
        BigDecimal total = student.getTotalCourseFee() == null ? BigDecimal.ZERO : student.getTotalCourseFee();
        BigDecimal paid = student.getPaidAmount() == null ? BigDecimal.ZERO : student.getPaidAmount();
        BigDecimal amount = payment.getAmount() == null ? BigDecimal.ZERO : BigDecimal.valueOf(payment.getAmount());
        BigDecimal balance = total.subtract(paid).max(BigDecimal.ZERO);
        if (amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Payment amount must be greater than zero");
        }
        if (amount.compareTo(balance) > 0) {
            throw new IllegalArgumentException("Payment cannot exceed the remaining balance");
        }
        payment.setStudent(student);
        // Set receipt number based on manual entry or auto-generation
        if (payment.getManualReceiptNumber() != null && !payment.getManualReceiptNumber().trim().isEmpty()) {
            if (paymentRepository.existsByReceiptNumberIgnoreCase(payment.getManualReceiptNumber().trim())) {
                throw new IllegalArgumentException("This receipt number is already in use");
            }
            payment.setReceiptNumber(payment.getManualReceiptNumber());
            payment.setIsManualReceipt(true);
        } else {
            payment.setReceiptNumber(generateReceiptNumber(payment));
            payment.setIsManualReceipt(false);
        }
        payment.setPaymentDate(LocalDateTime.now());
        payment.setStatus("PAID");
        Payment saved = paymentRepository.save(payment);
        student.setPaidAmount(paid.add(amount));
        student.setRemainingAmount(balance.subtract(amount));
        studentRepository.save(student);
        activityService.record("payment", "Payment received", "₹" + amount + " received from " + student.getName() + " (receipt " + saved.getReceiptNumber() + ").");
        return saved;
    }

    public List<Payment> getPaymentsByStudentId(Long studentId) {
        return paymentRepository.findByStudentId(studentId);
    }

    public List<Payment> getAllPayments() {
        return paymentRepository.findAll();
    }

    public Payment getPaymentById(Long id) {
        return paymentRepository.findById(id).orElse(null);
    }

    @Transactional
    public Payment updatePayment(Long id, Payment paymentDetails) {
        Payment payment = paymentRepository.findById(id).orElse(null);
        if (payment != null) {
            var student = payment.getStudent();
            BigDecimal previousPaidAmount = isPaidStatus(payment.getStatus())
                    ? BigDecimal.valueOf(payment.getAmount() == null ? 0 : payment.getAmount())
                    : BigDecimal.ZERO;

            // Only update fields that are provided (not null)
            if (paymentDetails.getAmount() != null) {
                if (paymentDetails.getAmount() <= 0) {
                    throw new IllegalArgumentException("Payment amount must be greater than zero");
                }
                payment.setAmount(paymentDetails.getAmount());
            }
            if (paymentDetails.getPaymentMethod() != null) {
                payment.setPaymentMethod(paymentDetails.getPaymentMethod());
            }
            if (paymentDetails.getDescription() != null) {
                payment.setDescription(paymentDetails.getDescription());
            }
            if (paymentDetails.getStatus() != null) {
                payment.setStatus(paymentDetails.getStatus());
            }
            
            // Update payment date if provided
            if (paymentDetails.getPaymentDate() != null) {
                payment.setPaymentDate(paymentDetails.getPaymentDate());
            }
            
            // Update receipt number - handle both direct receipt number and manual receipt number
            if (paymentDetails.getReceiptNumber() != null && !paymentDetails.getReceiptNumber().trim().isEmpty()) {
                payment.setReceiptNumber(paymentDetails.getReceiptNumber());
                payment.setManualReceiptNumber(paymentDetails.getReceiptNumber());
                payment.setIsManualReceipt(true);
            } else if (paymentDetails.getManualReceiptNumber() != null && !paymentDetails.getManualReceiptNumber().trim().isEmpty()) {
                payment.setReceiptNumber(paymentDetails.getManualReceiptNumber());
                payment.setManualReceiptNumber(paymentDetails.getManualReceiptNumber());
                payment.setIsManualReceipt(true);
            }

            BigDecimal updatedPaidAmount = isPaidStatus(payment.getStatus())
                    ? BigDecimal.valueOf(payment.getAmount() == null ? 0 : payment.getAmount())
                    : BigDecimal.ZERO;
            BigDecimal currentPaidAmount = student.getPaidAmount() == null
                    ? BigDecimal.ZERO : student.getPaidAmount();
            BigDecimal newPaidAmount = currentPaidAmount.subtract(previousPaidAmount)
                    .add(updatedPaidAmount).max(BigDecimal.ZERO);
            if (student.getTotalCourseFee() != null
                    && newPaidAmount.compareTo(student.getTotalCourseFee()) > 0) {
                throw new IllegalArgumentException("Payment cannot exceed the remaining balance");
            }
            student.setPaidAmount(newPaidAmount);
            if (student.getTotalCourseFee() != null) {
                student.setRemainingAmount(student.getTotalCourseFee().subtract(newPaidAmount).max(BigDecimal.ZERO));
            }
            studentRepository.save(student);
            return paymentRepository.save(payment);
        }
        return null;
    }

    @Transactional
    public void deletePayment(Long id) {
        Payment payment = paymentRepository.findById(id).orElseThrow(() ->
            new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Payment not found"));
        var student = payment.getStudent();
        if (student != null) {
            BigDecimal paid = student.getPaidAmount() == null ? BigDecimal.ZERO : student.getPaidAmount();
            BigDecimal total = student.getTotalCourseFee() == null ? BigDecimal.ZERO : student.getTotalCourseFee();
            BigDecimal amount = isPaidStatus(payment.getStatus()) && payment.getAmount() != null
                    ? BigDecimal.valueOf(payment.getAmount()) : BigDecimal.ZERO;
            student.setPaidAmount(paid.subtract(amount).max(BigDecimal.ZERO));
            student.setRemainingAmount(total.subtract(student.getPaidAmount()).max(BigDecimal.ZERO));
            studentRepository.save(student);
        }
        paymentRepository.delete(payment);
    }

    public org.springframework.data.domain.Page<Payment> getPaymentPage(int page, int size, String search) {
        return paymentRepository.searchPayments(search.trim().toLowerCase(java.util.Locale.ROOT),
            org.springframework.data.domain.PageRequest.of(Math.max(0, page), Math.max(1, Math.min(100, size)),
                org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "paymentDate", "id")));
    }

    public List<Payment> getStudentLedger(Long studentId) {
        return paymentRepository.findByStudentIdOrderByPaymentDateDesc(studentId);
    }

    private boolean isPaidStatus(String status) {
        return "PAID".equalsIgnoreCase(status) || "COMPLETED".equalsIgnoreCase(status);
    }

    private String generateReceiptNumber(Payment payment) {
        // A unique suffix prevents receipt numbers from being reused after deletion.
        String date = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd"));
        String sequence = java.util.UUID.randomUUID().toString().toUpperCase();
        return "REC-" + date + "-" + sequence;
    }
}
