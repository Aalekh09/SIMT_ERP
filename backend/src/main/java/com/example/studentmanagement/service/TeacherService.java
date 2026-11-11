package com.example.studentmanagement.service;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.example.studentmanagement.model.AppUser;
import com.example.studentmanagement.model.Teacher;
import com.example.studentmanagement.model.TeacherStatus;
import com.example.studentmanagement.model.UserRole;
import com.example.studentmanagement.model.Batch;
import com.example.studentmanagement.model.Student;
import com.example.studentmanagement.repository.BatchRepository;
import com.example.studentmanagement.repository.StudentRepository;
import com.example.studentmanagement.repository.TeacherRepository;
import com.example.studentmanagement.repository.AppUserRepository;

@Service
public class TeacherService {

    @Autowired
    private TeacherRepository teacherRepository;

    @Autowired
    private BatchRepository batchRepository;

    @Autowired
    private StudentRepository studentRepository;

    @Autowired
    private AppUserRepository appUserRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Transactional
    public Teacher createTeacher(Teacher teacher, String password) {
        if (teacher == null || teacher.getName() == null || teacher.getName().isBlank()
                || teacher.getEmail() == null || teacher.getEmail().isBlank()
                || teacher.getPhone() == null || teacher.getPhone().isBlank()
                || teacher.getSubject() == null || teacher.getSubject().isBlank()
                || teacher.getStatus() == null
                || password == null || password.length() < 8) {
            throw new IllegalArgumentException(
                    "Name, email, phone, subject, status, and a password of at least 8 characters are required");
        }
        String email = teacher.getEmail().trim().toLowerCase(java.util.Locale.ROOT);
        if (teacherRepository.findByEmailIgnoreCase(email).isPresent()
                || appUserRepository.findByUsernameIgnoreCase(email).isPresent()) {
            throw new IllegalArgumentException("An account with this email already exists");
        }
        teacher.setEmail(email);
        Teacher savedTeacher = teacherRepository.saveAndFlush(teacher);

        AppUser account = new AppUser();
        account.setUsername(email);
        account.setPasswordHash(passwordEncoder.encode(password));
        account.setRole(UserRole.TEACHER);
        account.setTeacherId(savedTeacher.getId());
        appUserRepository.save(account);
        return savedTeacher;
    }

    public List<Teacher> getAllTeachers() {
        return teacherRepository.findAll();
    }

    public Teacher getTeacherById(Long id) {
        return teacherRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Teacher not found with id: " + id));
    }

    @Transactional
    public Teacher updateTeacher(Long id, Teacher teacherDetails) {
        if (teacherDetails == null || teacherDetails.getName() == null || teacherDetails.getName().isBlank()
                || teacherDetails.getEmail() == null || teacherDetails.getEmail().isBlank()
                || teacherDetails.getPhone() == null || teacherDetails.getPhone().isBlank()
                || teacherDetails.getSubject() == null || teacherDetails.getSubject().isBlank()
                || teacherDetails.getStatus() == null) {
            throw new IllegalArgumentException("Name, email, phone, subject, and status are required");
        }
        Teacher teacher = getTeacherById(id);
        String email = teacherDetails.getEmail().trim().toLowerCase(java.util.Locale.ROOT);
        appUserRepository.findByUsernameIgnoreCase(email)
                .filter(account -> !id.equals(account.getTeacherId()))
                .ifPresent(account -> {
                    throw new IllegalArgumentException("An account with this email already exists");
                });
        teacher.setName(teacherDetails.getName());
        teacher.setEmail(email);
        teacher.setPhone(teacherDetails.getPhone());
        teacher.setSubject(teacherDetails.getSubject());
        teacher.setStatus(teacherDetails.getStatus());
        Teacher updatedTeacher = teacherRepository.save(teacher);
        appUserRepository.findByTeacherId(id).ifPresent(account -> {
            account.setUsername(email);
            appUserRepository.save(account);
        });
        return updatedTeacher;
    }

    @Transactional
    public void deleteTeacher(Long id) {
        Teacher teacher = getTeacherById(id);
        appUserRepository.findByTeacherId(id).ifPresent(appUserRepository::delete);
        List<Student> assignedStudents = studentRepository.findByTeacher(teacher);
        assignedStudents.forEach(student -> student.setTeacher(null));
        studentRepository.saveAll(assignedStudents);

        // Clean up batches first to avoid FK constraint issues.
        // Policy: deleting a teacher also deletes their batches, and unassigns students from those batches.
        List<Batch> batches = batchRepository.findByTeacherId(id);
        for (Batch batch : batches) {
            // Detach students from batch (both sides)
            if (batch.getStudents() != null && !batch.getStudents().isEmpty()) {
                for (Student student : batch.getStudents()) {
                    if (student.getBatches() != null) {
                        student.getBatches().remove(batch);
                    }
                }
                studentRepository.saveAll(batch.getStudents());
                batch.getStudents().clear();
            }

            batch.setTeacher(null);
            batchRepository.save(batch);
            batchRepository.deleteById(batch.getId());
        }

        teacherRepository.delete(teacher);
    }

    public List<Teacher> getTeachersByStatus(String status) {
        TeacherStatus teacherStatus;
        try {
            teacherStatus = TeacherStatus.valueOf(status.toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new RuntimeException("Invalid status: " + status);
        }
        return teacherRepository.findByStatus(teacherStatus);
    }
} 