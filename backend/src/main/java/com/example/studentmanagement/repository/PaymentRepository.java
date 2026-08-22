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
    List<Payment> findByStudentId(Long studentId);
    List<Payment> findByStatus(String status);
    List<Payment> findByStudentIdOrderByPaymentDateDesc(Long studentId);

    @Query("select p.paymentDate, p.amount from Payment p where p.paymentDate >= :startDate")
    List<Object[]> findRevenueRowsSince(@Param("startDate") LocalDateTime startDate);
}
