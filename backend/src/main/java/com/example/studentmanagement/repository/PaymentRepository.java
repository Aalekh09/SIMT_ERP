package com.example.studentmanagement.repository;

import java.util.List;
import java.time.LocalDateTime;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.example.studentmanagement.model.Payment;

@Repository
public interface PaymentRepository extends JpaRepository<Payment, Long> {
    boolean existsByReceiptNumberIgnoreCase(String receiptNumber);
    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = "student")
    @Query("select p from Payment p left join p.student s where :search = '' or lower(concat(coalesce(p.receiptNumber, ''), ' ', coalesce(s.name, ''), ' ', coalesce(s.fatherName, ''), ' ', coalesce(s.courses, ''), ' ', coalesce(p.paymentMethod, ''), ' ', coalesce(p.status, ''), ' ', cast(p.amount as string))) like concat('%', :search, '%')")
    org.springframework.data.domain.Page<Payment> searchPayments(@Param("search") String search, org.springframework.data.domain.Pageable pageable);

    List<Payment> findByStudentId(Long studentId);
    List<Payment> findByStatus(String status);
    List<Payment> findByStudentIdOrderByPaymentDateDesc(Long studentId);

    @Query("select p.paymentDate, p.amount from Payment p where p.paymentDate >= :startDate")
    List<Object[]> findRevenueRowsSince(@Param("startDate") LocalDateTime startDate);
}
