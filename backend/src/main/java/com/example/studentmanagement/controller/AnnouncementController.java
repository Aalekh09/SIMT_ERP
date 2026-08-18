package com.example.studentmanagement.controller;

import java.time.LocalDateTime;
import java.util.List;
import org.springframework.web.bind.annotation.*;
import com.example.studentmanagement.model.Announcement;
import com.example.studentmanagement.repository.AnnouncementRepository;

@RestController
@RequestMapping("/api/announcements")
public class AnnouncementController {
    private final AnnouncementRepository repository;
    public AnnouncementController(AnnouncementRepository repository) { this.repository = repository; }

    @GetMapping public List<Announcement> all() { return repository.findAll(); }
    @PostMapping public Announcement create(@RequestBody Announcement announcement) {
        announcement.setId(null);
        announcement.setPublishedAt(LocalDateTime.now());
        return repository.save(announcement);
    }
    @PutMapping("/{id}") public Announcement update(@PathVariable Long id, @RequestBody Announcement input) {
        Announcement current = repository.findById(id).orElseThrow();
        current.setTitle(input.getTitle()); current.setMessage(input.getMessage()); current.setActive(input.isActive());
        return repository.save(current);
    }
    @DeleteMapping("/{id}") public void delete(@PathVariable Long id) { repository.deleteById(id); }
}
