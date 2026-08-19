package com.example.studentmanagement.controller;

import com.example.studentmanagement.model.Batch;
import com.example.studentmanagement.model.Student;
import com.example.studentmanagement.model.Teacher;
import com.example.studentmanagement.repository.BatchRepository;
import com.example.studentmanagement.repository.StudentRepository;
import com.example.studentmanagement.repository.TeacherRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@RestController
@RequestMapping("/api/batches")
public class BatchController {
    @Autowired
    private BatchRepository batchRepository;
    @Autowired
    private StudentRepository studentRepository;
    @Autowired
    private TeacherRepository teacherRepository;

    @GetMapping
    public List<Batch> getAllBatches() {
        return batchRepository.findAll();
    }

    @GetMapping(params = "teacherId")
    public List<Batch> getBatchesByTeacher(@RequestParam Long teacherId) {
        return batchRepository.findByTeacherId(teacherId);
    }

    @PostMapping
    public Batch createBatch(@RequestBody Batch batch) {
        return batchRepository.save(batch);
    }

    @PutMapping("/{id}")
    public Batch updateBatch(@PathVariable Long id, @RequestBody Batch batch) {
        batch.setId(id);
        return batchRepository.save(batch);
    }

    @DeleteMapping("/{id}")
    public void deleteBatch(@PathVariable Long id) {
        batchRepository.deleteById(id);
    }

    // Assign students to a batch
    @PostMapping("/{batchId}/students")
    public Batch assignStudentsToBatch(@PathVariable Long batchId, @RequestBody List<Long> studentIds) {
        Optional<Batch> batchOpt = batchRepository.findById(batchId);
        if (batchOpt.isEmpty()) throw new RuntimeException("Batch not found");
        Batch batch = batchOpt.get();
        Set<Student> students = new HashSet<>(studentRepository.findAllById(studentIds));
        students.forEach(student -> {
            student.setTimingStartTime(batch.getStartTime());
            student.setTimingEndTime(batch.getEndTime());
        });
        studentRepository.saveAll(students);
        batch.setStudents(students);
        return batchRepository.save(batch);
    }

    // Get students in a batch
    @GetMapping("/{batchId}/students")
    public Set<Student> getStudentsInBatch(@PathVariable Long batchId) {
        return batchRepository.findById(batchId).map(Batch::getStudents).orElse(Set.of());
    }

    // Assign teacher to a batch
    @PutMapping("/{batchId}/teacher/{teacherId}")
    public Batch assignTeacherToBatch(@PathVariable Long batchId, @PathVariable Long teacherId) {
        Optional<Batch> batchOpt = batchRepository.findById(batchId);
        Optional<Teacher> teacherOpt = teacherRepository.findById(teacherId);
        
        if (batchOpt.isEmpty()) throw new RuntimeException("Batch not found");
        if (teacherOpt.isEmpty()) throw new RuntimeException("Teacher not found");
        
        Batch batch = batchOpt.get();
        Teacher teacher = teacherOpt.get();
        
        batch.setTeacher(teacher);
        return batchRepository.save(batch);
    }

    // Create batch with teacher assignment
    @PostMapping("/with-teacher")
    public Batch createBatchWithTeacher(@RequestBody Map<String, Object> batchData) {
        Batch batch = new Batch();
        batch.setName((String) batchData.get("name"));
        
        if (batchData.containsKey("startTime")) {
            batch.setStartTime(java.time.LocalTime.parse((String) batchData.get("startTime")));
        }
        if (batchData.containsKey("endTime")) {
            batch.setEndTime(java.time.LocalTime.parse((String) batchData.get("endTime")));
        }
        
        if (batchData.containsKey("teacherId")) {
            Long teacherId = ((Number) batchData.get("teacherId")).longValue();
            Teacher teacher = teacherRepository.findById(teacherId)
                .orElseThrow(() -> new RuntimeException("Teacher not found"));
            batch.setTeacher(teacher);
        }
        
        return batchRepository.save(batch);
    }
}
