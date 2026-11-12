package com.example.studentmanagement.config;

import com.example.studentmanagement.model.Batch;
import com.example.studentmanagement.repository.BatchRepository;
import com.example.studentmanagement.repository.AppUserRepository;
import com.example.studentmanagement.repository.StudentRepository;
import com.example.studentmanagement.repository.AnnouncementRepository;
import com.example.studentmanagement.service.StudentService;
import com.example.studentmanagement.model.AppUser;
import com.example.studentmanagement.model.Student;
import com.example.studentmanagement.model.UserRole;
import com.example.studentmanagement.model.Announcement;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

@Component
@ConditionalOnProperty(name = "app.seed.enabled", havingValue = "true", matchIfMissing = true)
public class DataInitializer implements CommandLineRunner {

    @Autowired
    private BatchRepository batchRepository;

    @Autowired
    private StudentService studentService;

    @Autowired
    private AppUserRepository appUserRepository;

    @Autowired
    private StudentRepository studentRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private AnnouncementRepository announcementRepository;

    @Value("${app.seed.admin.username:admin}")
    private String adminUsername;

    @Value("${app.seed.admin.password:Admin@12345}")
    private String adminPassword;

    @Override
    public void run(String... args) throws Exception {
        // Keep PostgreSQL's generated student IDs ahead of imported/restored rows.
        studentService.synchronizeStudentIdSequence();

        seedAdmin();
        seedAnnouncement();

        // Check if batches exist, if not create default batches
        if (batchRepository.count() == 0) {
            createHourlyBatches();
        }

        if (studentRepository.count() == 0) {
            seedStudent();
        }
    }

    private void seedAnnouncement() {
        if (announcementRepository.count() > 0) return;
        Announcement announcement = new Announcement();
        announcement.setTitle("Welcome to the Student Portal");
        announcement.setMessage("You can now review your profile, fees, receipts, certificates and ID card online.");
        announcementRepository.save(announcement);
    }

    private void seedAdmin() {
        seedAdminAccount(adminUsername, adminPassword);

        // Migrate the two existing frontend-only administrator accounts into
        // database-backed authentication. Passwords are stored only as BCrypt hashes.
        seedAdminAccount("aalekh", "0001");
        seedAdminAccount("saha", "1994");
    }

    private void seedAdminAccount(String username, String password) {
        if (appUserRepository.findByUsernameIgnoreCase(username).isPresent()) return;

        AppUser admin = new AppUser();
        admin.setUsername(username);
        admin.setPasswordHash(passwordEncoder.encode(password));
        admin.setRole(UserRole.ADMIN);
        appUserRepository.save(admin);
    }

    private void seedStudent() {
        Student student = new Student();
        student.setName("DEMO STUDENT");
        student.setFatherName("DEMO FATHER");
        student.setMotherName("DEMO MOTHER");
        student.setDob("2005-05-15");
        student.setEmail("student@example.com");
        student.setPhoneNumber("9000000000");
        student.setAddress("DEMO ADDRESS");
        student.setCourses("DCA");
        student.setCourseDuration("6 Months");
        student.setTotalCourseFee(new java.math.BigDecimal("12000.00"));
        student.setAdmissionDate(java.time.LocalDate.now());
        studentService.createStudent(student);
    }

    private void createHourlyBatches() {
        List<Batch> batches = new ArrayList<>();
        LocalTime start = LocalTime.of(7, 0);
        LocalTime end = LocalTime.of(21, 0); // 9 PM
        while (start.isBefore(end)) {
            LocalTime batchEnd = start.plusHours(1);
            String name = String.format("%02d:00-%02d:00 Batch", start.getHour(), batchEnd.getHour());
            Batch batch = new Batch();
            batch.setName(name);
            batch.setStartTime(start);
            batch.setEndTime(batchEnd);
            batches.add(batch);
            start = batchEnd;
        }
        batchRepository.saveAll(batches);
        System.out.println("Hourly batches from 7 AM to 9 PM created successfully!");
    }
}
