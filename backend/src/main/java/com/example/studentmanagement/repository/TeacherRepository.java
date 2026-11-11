package com.example.studentmanagement.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.example.studentmanagement.model.Teacher;
import com.example.studentmanagement.model.TeacherStatus;

@Repository
public interface TeacherRepository extends JpaRepository<Teacher, Long> {
    List<Teacher> findByStatus(TeacherStatus status);
    Optional<Teacher> findByEmailIgnoreCase(String email);
}