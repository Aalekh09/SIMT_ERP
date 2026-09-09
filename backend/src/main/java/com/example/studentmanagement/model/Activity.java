package com.example.studentmanagement.model;

import java.time.LocalDateTime;
import jakarta.persistence.*;

@Entity
@Table(name = "activities", indexes = @Index(name = "idx_activities_created", columnList = "created_at"))
public class Activity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false) private String type;
    @Column(nullable = false) private String title;
    @Column(nullable = false, length = 1000) private String description;
    @Column(name = "audience", nullable = false) private String audience = "ADMIN";
    @Column(name = "created_at", nullable = false) private LocalDateTime createdAt = LocalDateTime.now();
    private boolean read = false;
    public Long getId() { return id; } public String getType() { return type; } public void setType(String value) { type = value; }
    public String getTitle() { return title; } public void setTitle(String value) { title = value; }
    public String getDescription() { return description; } public void setDescription(String value) { description = value; }
    public String getAudience() { return audience; } public void setAudience(String value) { audience = value; }
    public LocalDateTime getCreatedAt() { return createdAt; } public boolean isRead() { return read; } public void setRead(boolean value) { read = value; }
}
