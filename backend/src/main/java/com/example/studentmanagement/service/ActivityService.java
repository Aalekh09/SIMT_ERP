package com.example.studentmanagement.service;
import com.example.studentmanagement.model.Activity;
import com.example.studentmanagement.repository.ActivityRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

@Service
public class ActivityService {
    private final ActivityRepository repository;
    public ActivityService(ActivityRepository repository) { this.repository = repository; }
    public void record(String type, String title, String description) {
        Activity activity = new Activity(); activity.setType(type); activity.setTitle(title); activity.setDescription(description);
        repository.save(activity);
    }
    public List<Activity> recent() { return repository.findTop50ByAudienceOrderByCreatedAtDesc("ADMIN"); }
    public long unread() { return repository.countByAudienceAndReadFalse("ADMIN"); }
    @Transactional public void markAllRead() { recent().forEach(a -> a.setRead(true)); }
}
