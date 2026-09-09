package com.example.studentmanagement.repository;

import com.example.studentmanagement.model.Certificate;
import com.example.studentmanagement.model.Student;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface CertificateRepository extends JpaRepository<Certificate, Long> {
    boolean existsByRegistrationNumberIgnoreCase(String registrationNumber);
    @EntityGraph(attributePaths = "student")
    @Query("select c from Certificate c left join c.student s "
            + "where (:status = '' or lower(coalesce(c.status, '')) = :status) "
            + "and (:search = '' or lower(concat(coalesce(c.studentName, ''), ' ', "
            + "coalesce(s.name, ''), ' ', coalesce(c.registrationNumber, ''), ' ', "
            + "coalesce(c.type, ''), ' ', coalesce(c.fathersName, ''))) "
            + "like concat('%', :search, '%'))")
    Page<Certificate> searchCertificates(@Param("search") String search,
            @Param("status") String status, Pageable pageable);

    List<Certificate> findByStudent(Student student);
    List<Certificate> findByRegistrationNumber(String registrationNumber);
    List<Certificate> findByRollNumber(String rollNumber);
}
