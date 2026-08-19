package com.example.studentmanagement.repository;

import com.example.studentmanagement.model.Batch;
import com.example.studentmanagement.model.Student;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import org.springframework.data.jpa.repository.Query;

public interface BatchRepository extends JpaRepository<Batch, Long> {
    List<Batch> findByTeacherId(Long teacherId);
    List<Batch> findByStudentsContaining(Student student);

    @Query("select distinct b from Batch b left join fetch b.students")
    List<Batch> findAllWithStudents();
}
