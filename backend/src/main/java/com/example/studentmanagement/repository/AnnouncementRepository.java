package com.example.studentmanagement.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import com.example.studentmanagement.model.Announcement;

public interface AnnouncementRepository extends JpaRepository<Announcement, Long> {
    List<Announcement> findByActiveTrueOrderByPublishedAtDesc();
}
