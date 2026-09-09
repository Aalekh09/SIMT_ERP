package com.example.studentmanagement.repository;
import com.example.studentmanagement.model.Activity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface ActivityRepository extends JpaRepository<Activity, Long> {
    List<Activity> findTop50ByAudienceOrderByCreatedAtDesc(String audience);
    long countByAudienceAndReadFalse(String audience);
}
