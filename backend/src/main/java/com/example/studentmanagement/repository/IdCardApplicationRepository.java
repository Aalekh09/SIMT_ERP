package com.example.studentmanagement.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.example.studentmanagement.model.IdCardApplication;

@Repository
public interface IdCardApplicationRepository extends JpaRepository<IdCardApplication, Long> {
    @EntityGraph(attributePaths = "student")
    Optional<IdCardApplication> findFirstByStudentIdOrderBySubmittedAtDesc(Long studentId);

    @EntityGraph(attributePaths = "student")
    Optional<IdCardApplication> findFirstByStudentIdAndStatusOrderBySubmittedAtDesc(Long studentId, String status);

    @EntityGraph(attributePaths = "student")
    List<IdCardApplication> findAllByOrderBySubmittedAtDesc();

    @EntityGraph(attributePaths = "student")
    Optional<IdCardApplication> findById(Long id);
}
