package com.example.studentmanagement.controller;
import com.example.studentmanagement.service.ActivityService;
import org.springframework.web.bind.annotation.*;
import java.util.Map;
@RestController @RequestMapping("/api/activities") public class ActivityController {
    private final ActivityService service;
    public ActivityController(ActivityService service) { this.service = service; }
    @GetMapping public Map<String,Object> recent() { return Map.of("activities", service.recent(), "unread", service.unread()); }
    @PostMapping("/mark-read") public Map<String,Object> markRead() { service.markAllRead(); return Map.of("ok", true); }
}
