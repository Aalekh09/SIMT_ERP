package com.example.studentmanagement.repository;

import com.example.studentmanagement.model.Batch;
import com.example.studentmanagement.model.Student;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface BatchRepository extends JpaRepository<Batch, Long> {
    List<Batch> findByTeacherId(Long teacherId);
    List<Batch> findByStudentsContaining(Student student);
} 