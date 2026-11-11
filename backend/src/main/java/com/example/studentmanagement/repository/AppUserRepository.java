package com.example.studentmanagement.repository;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import com.example.studentmanagement.model.AppUser;

public interface AppUserRepository extends JpaRepository<AppUser, Long> {
    Optional<AppUser> findByUsernameIgnoreCase(String username);
    Optional<AppUser> findByStudentId(Long studentId);
    Optional<AppUser> findByTeacherId(Long teacherId);
}
