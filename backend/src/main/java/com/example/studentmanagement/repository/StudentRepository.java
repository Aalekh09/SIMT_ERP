package com.example.studentmanagement.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.example.studentmanagement.model.Student;
import com.example.studentmanagement.model.Teacher;

@Repository
public interface StudentRepository extends JpaRepository<Student, Long> {
    Optional<Student> findByPhoneNumber(String phoneNumber);
    List<Student> findByPhoneNumberOrderByIdDesc(String phoneNumber);
    List<Student> findByTeacher(Teacher teacher);
    boolean existsByStudentCode(String studentCode);
    Optional<Student> findByStudentCodeIgnoreCase(String studentCode);
}
