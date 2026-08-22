package com.example.studentmanagement.controller;

import com.example.studentmanagement.model.Teacher;
import com.example.studentmanagement.model.Student;
import com.example.studentmanagement.service.TeacherService;
import com.example.studentmanagement.service.StudentService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/teachers")
public class TeacherController {

    @Autowired
    private TeacherService teacherService;

    @Autowired
    private StudentService studentService;

    @PostMapping
    public ResponseEntity<Teacher> createTeacher(@RequestBody Teacher teacher) {
        return ResponseEntity.ok(teacherService.createTeacher(teacher));
    }

    @GetMapping
    public ResponseEntity<List<Teacher>> getAllTeachers() {
        return ResponseEntity.ok(teacherService.getAllTeachers());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Teacher> getTeacherById(@PathVariable Long id) {
        return ResponseEntity.ok(teacherService.getTeacherById(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Teacher> updateTeacher(@PathVariable Long id, @RequestBody Teacher teacher) {
        return ResponseEntity.ok(teacherService.updateTeacher(id, teacher));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteTeacher(@PathVariable Long id) {
        teacherService.deleteTeacher(id);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/status/{status}")
    public ResponseEntity<List<Teacher>> getTeachersByStatus(@PathVariable String status) {
        return ResponseEntity.ok(teacherService.getTeachersByStatus(status));
    }

    // Get teachers with their students, batches, and timing information
    @GetMapping("/with-students")
    public ResponseEntity<List<Map<String, Object>>> getTeachersWithStudents() {
        List<Teacher> teachers = teacherService.getAllTeachers();
        
        List<Map<String, Object>> teachersWithStudents = teachers.stream().map(teacher -> {
            // Direct assignment (no batch required for teacher reports)
            List<Student> assignedStudents = studentService.getStudentsByTeacher(teacher);

            List<Map<String, Object>> studentDetails = assignedStudents.stream().map(student -> {
                Map<String, Object> s = new java.util.HashMap<>();
                s.put("id", student.getId());
                s.put("name", student.getName());
                s.put("fatherName", student.getFatherName());
                s.put("courses", student.getCourses());
                s.put("email", student.getEmail());
                s.put("phoneNumber", student.getPhoneNumber());
                s.put("admissionDate", student.getAdmissionDate());
                s.put("timingStartTime", student.getTimingStartTime());
                s.put("timingEndTime", student.getTimingEndTime());
                s.put("totalCourseFee", student.getTotalCourseFee());
                s.put("paidAmount", student.getPaidAmount());
                s.put("remainingAmount", student.getRemainingAmount());
                s.put("completed", student.getCompleted());
                return s;
            }).collect(Collectors.toList());

            java.math.BigDecimal totalFees = assignedStudents.stream()
                    .map(Student::getTotalCourseFee).filter(java.util.Objects::nonNull)
                    .reduce(java.math.BigDecimal.ZERO, java.math.BigDecimal::add);
            java.math.BigDecimal totalPaid = assignedStudents.stream()
                    .map(Student::getPaidAmount).filter(java.util.Objects::nonNull)
                    .reduce(java.math.BigDecimal.ZERO, java.math.BigDecimal::add);
            java.math.BigDecimal totalPending = assignedStudents.stream()
                    .map(Student::getRemainingAmount).filter(java.util.Objects::nonNull)
                    .reduce(java.math.BigDecimal.ZERO, java.math.BigDecimal::add);

            Map<String, Object> result = new java.util.LinkedHashMap<>();
            result.put("teacherId", teacher.getId());
            result.put("teacherName", teacher.getName());
            result.put("subject", teacher.getSubject());
            result.put("email", teacher.getEmail());
            result.put("phone", teacher.getPhone());
            result.put("status", teacher.getStatus());
            result.put("students", studentDetails);
            result.put("totalStudents", studentDetails.size());
            result.put("totalFees", totalFees);
            result.put("totalPaid", totalPaid);
            result.put("totalPending", totalPending);
            return result;
        }).collect(Collectors.toList());
        
        return ResponseEntity.ok(teachersWithStudents);
    }

    // Assign a student to a teacher (student can be unassigned before)
    @PostMapping("/{teacherId}/students/{studentId}")
    public ResponseEntity<Student> assignStudentToTeacher(@PathVariable Long teacherId, @PathVariable Long studentId) {
        Teacher teacher = teacherService.getTeacherById(teacherId);
        return ResponseEntity.ok(studentService.assignStudentToTeacher(studentId, teacher));
    }

    // Shift student from current teacher to another teacher (same as assign, but explicit endpoint)
    @PutMapping("/{teacherId}/students/{studentId}")
    public ResponseEntity<Student> shiftStudentToTeacher(@PathVariable Long teacherId, @PathVariable Long studentId) {
        Teacher teacher = teacherService.getTeacherById(teacherId);
        return ResponseEntity.ok(studentService.assignStudentToTeacher(studentId, teacher));
    }

    // Unassign student from any teacher
    @DeleteMapping("/students/{studentId}")
    public ResponseEntity<Student> unassignStudentFromTeacher(@PathVariable Long studentId) {
        return ResponseEntity.ok(studentService.unassignStudentFromTeacher(studentId));
    }
}
