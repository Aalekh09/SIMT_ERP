package com.example.studentmanagement.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.example.studentmanagement.model.CertificateApplication;

@Repository
public interface CertificateApplicationRepository extends JpaRepository<CertificateApplication, Long> {
    @EntityGraph(attributePaths = "student")
    Optional<CertificateApplication> findFirstByStudentIdAndStatusOrderBySubmittedAtDesc(Long studentId, String status);

    @EntityGraph(attributePaths = "student")
    Optional<CertificateApplication> findFirstByStudentIdOrderBySubmittedAtDesc(Long studentId);

    @EntityGraph(attributePaths = "student")
    List<CertificateApplication> findByStatusOrderBySubmittedAtAsc(String status);

    @EntityGraph(attributePaths = "student")
    Optional<CertificateApplication> findById(Long id);
}
