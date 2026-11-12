package com.example.studentmanagement.controller;

import com.example.studentmanagement.model.Student;
import com.example.studentmanagement.model.Batch;
import com.example.studentmanagement.service.StudentService;
import com.example.studentmanagement.repository.BatchRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.math.BigDecimal;
import java.time.LocalDate;

@RestController
@RequestMapping("/api/students")
@CrossOrigin(origins = "*")
public class StudentController {

    @Autowired
    private StudentService studentService;
    
    @Autowired
    private BatchRepository batchRepository;

    @PostMapping
    public ResponseEntity<?> createStudent(@RequestBody Student student) {
        try { return ResponseEntity.ok(studentService.createStudent(student)); }
        catch (IllegalArgumentException exception) { return ResponseEntity.badRequest().body(Map.of("message", exception.getMessage())); }
    }

    @PostMapping("/with-document")
    public ResponseEntity<?> createStudentWithDocument(
            @RequestParam("name") String name,
            @RequestParam("fatherName") String fatherName,
            @RequestParam("motherName") String motherName,
            @RequestParam("dob") String dob,
            @RequestParam("email") String email,
            @RequestParam("phoneNumber") String phoneNumber,
            @RequestParam("address") String address,
            @RequestParam("courses") String courses,
            @RequestParam("courseDuration") String courseDuration,
            @RequestParam("totalCourseFee") String totalCourseFee,
            @RequestParam("admissionDate") String admissionDate,
            @RequestParam(value = "studentId", required = false) Long studentId,
            @RequestParam(value = "batchId", required = false) Long batchId,
            @RequestParam(value = "tenthClassDocument", required = false) MultipartFile tenthClassDocument,
            @RequestParam(value = "photo", required = false) MultipartFile photo) {
        
        try {
            if (name == null || name.isBlank() || fatherName == null || fatherName.isBlank() || motherName == null || motherName.isBlank()
                    || dob == null || dob.isBlank() || email == null || email.isBlank() || phoneNumber == null || phoneNumber.isBlank()
                    || address == null || address.isBlank() || courses == null || courses.isBlank() || courseDuration == null || courseDuration.isBlank()
                    || totalCourseFee == null || totalCourseFee.isBlank() || admissionDate == null || admissionDate.isBlank()) {
                return ResponseEntity.badRequest().body(Map.of("message", "Please fill in all required student fields before submitting."));
            }

            System.out.println("Creating student with document upload...");
            System.out.println("Student name: " + name);
            System.out.println("File received: " + (tenthClassDocument != null ? tenthClassDocument.getOriginalFilename() : "null"));
            System.out.println("File size: " + (tenthClassDocument != null ? tenthClassDocument.getSize() : "0"));
            
            Student student = new Student();
            if (studentId != null) {
                String requestedCode = String.format("STU%04d", studentId);
                if (studentId <= 0 || studentService.studentCodeExists(requestedCode)) {
                    return ResponseEntity.badRequest().body(Map.of("message", "The manually entered student ID is invalid or already in use."));
                }
                student.setStudentCode(requestedCode);
            }
            student.setName(name);
            student.setFatherName(fatherName);
            student.setMotherName(motherName);
            student.setDob(dob);
            student.setEmail(email);
            student.setPhoneNumber(phoneNumber);
            student.setAddress(address);
            student.setCourses(courses);
            student.setCourseDuration(courseDuration);

            BigDecimal courseFee;
            try {
                courseFee = new BigDecimal(totalCourseFee.trim());
            } catch (NumberFormatException e) {
                return ResponseEntity.badRequest().body(Map.of("message", "Total course fee must be a valid number."));
            }
            if (courseFee.signum() < 0) {
                return ResponseEntity.badRequest().body(Map.of("message", "Total course fee cannot be negative"));
            }
            student.setTotalCourseFee(courseFee);
            student.setPaidAmount(java.math.BigDecimal.ZERO);
            student.setRemainingAmount(courseFee);
            student.setAdmissionDate(admissionDate == null || admissionDate.isBlank()
                    ? LocalDate.now()
                    : LocalDate.parse(admissionDate));

            // Handle file upload
            if (tenthClassDocument != null && !tenthClassDocument.isEmpty()) {
                System.out.println("Processing file upload...");
                String documentPath = saveDocument(tenthClassDocument, "tenth_class");
                student.setTenthClassDocument(documentPath);
                System.out.println("Document saved with filename: " + documentPath);
            } else {
                System.out.println("No file to upload");
            }
            if (photo != null && !photo.isEmpty()) {
                if (photo.getContentType() == null || !photo.getContentType().startsWith("image/")) {
                    return ResponseEntity.badRequest().body(Map.of("message", "Student photo must be an image file."));
                }
                student.setPhoto(saveDocument(photo, "student_photo"));
            }

            Student savedStudent = studentService.createStudent(student);
            if (savedStudent.getStudentCode() == null || savedStudent.getStudentCode().isBlank()) {
                savedStudent.setStudentCode(String.format("STU%04d", savedStudent.getId()));
                savedStudent = studentService.updateStudent(savedStudent.getId(), savedStudent);
            }
            System.out.println("Student created with ID: " + savedStudent.getId());
            
            // Assign student to batch if batchId is provided
            if (batchId != null) {
                try {
                    studentService.assignStudentToBatch(savedStudent.getId(), batchId);
                    System.out.println("Student assigned to batch ID: " + batchId);
                } catch (Exception e) {
                    System.out.println("Warning: Failed to assign student to batch: " + e.getMessage());
                    // Don't fail the whole operation if batch assignment fails
                }
            }
            
            return ResponseEntity.ok(savedStudent);
        } catch (Exception e) {
            System.out.println("Error creating student: " + e.getMessage());
            e.printStackTrace();
            return ResponseEntity.badRequest().body(Map.of(
                    "message", "Unable to add student. Please verify the details and try again."));
        }
    }

    @GetMapping
    public ResponseEntity<List<Student>> getAllStudents() {
        return ResponseEntity.ok(studentService.getAllStudents());
    }

    @PatchMapping("/{id}/complete")
    public ResponseEntity<Student> updateStudentCompleteStatus(
            @PathVariable Long id,
            @RequestBody Map<String, Boolean> requestBody) {
        Student student = studentService.getStudentById(id);
        if (student == null) {
            return ResponseEntity.notFound().build();
        }
        
        Boolean completed = requestBody.get("completed");
        if (completed != null) {
            return ResponseEntity.ok(studentService.updateCompletionStatus(id, completed));
        }
        
        return ResponseEntity.badRequest().build();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Student> getStudentById(@PathVariable Long id) {
        return ResponseEntity.ok(studentService.refreshCompletionStatus(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateStudent(@PathVariable Long id, @RequestBody Student student) {
        try { return ResponseEntity.ok(studentService.updateStudent(id, student)); }
        catch (IllegalArgumentException exception) { return ResponseEntity.badRequest().body(Map.of("message", exception.getMessage())); }
    }

    @PostMapping("/{id}/photo")
    public ResponseEntity<?> updateStudentPhoto(@PathVariable Long id,
            @RequestParam("photo") MultipartFile photo) {
        try {
            if (photo == null || photo.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("message", "Please select a student photo."));
            }
            if (photo.getSize() > 5 * 1024 * 1024) {
                return ResponseEntity.badRequest().body(Map.of("message", "Student photo must be less than 5MB."));
            }
            if (photo.getContentType() == null || !photo.getContentType().startsWith("image/")) {
                return ResponseEntity.badRequest().body(Map.of("message", "Student photo must be an image file."));
            }
            String filename = saveDocument(photo, "student_photo");
            return ResponseEntity.ok(studentService.updateStudentPhoto(id, filename));
        } catch (Exception exception) {
            exception.printStackTrace();
            return ResponseEntity.badRequest().body(Map.of("message", "Unable to upload student photo."));
        }
    }

    // Payment-only update (prevents sending huge student JSON from frontend)
    @PostMapping("/{id}/payments")
    public ResponseEntity<Student> addPaymentToStudent(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        try {
            if (!body.containsKey("amount")) {
                return ResponseEntity.status(HttpStatus.BAD_REQUEST).build();
            }
            java.math.BigDecimal amount = new java.math.BigDecimal(String.valueOf(body.get("amount")));
            return ResponseEntity.ok(studentService.updatePayment(id, amount));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).build();
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteStudent(@PathVariable Long id) {
        studentService.deleteStudent(id);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/{id}/batches")
    public ResponseEntity<List<Batch>> getStudentBatches(@PathVariable Long id) {
        try {
            Student student = studentService.getStudentById(id);
            return ResponseEntity.ok(batchRepository.findByStudentsContaining(student));
        } catch (Exception e) {
            return ResponseEntity.notFound().build();
        }
    }

    @GetMapping("/search")
    public ResponseEntity<List<Student>> searchStudents(
            @RequestParam(required = false) String name,
            @RequestParam(required = false) String email,
            @RequestParam(required = false) String phone) {
        return ResponseEntity.ok(studentService.searchStudents(name, email, phone));
    }

    // Search by any: student name, father's name, roll (student id), phone number
    @GetMapping("/search-advanced")
    public ResponseEntity<List<Student>> searchStudentsAdvanced(@RequestParam(required = false, name = "q") String query) {
        return ResponseEntity.ok(studentService.searchStudentsAdvanced(query));
    }

    @GetMapping("/document/{filename}")
    public ResponseEntity<org.springframework.core.io.Resource> getDocument(@PathVariable String filename) {
        return serveUploadedFile(filename);
    }

    @GetMapping("/photo/{filename}")
    public ResponseEntity<org.springframework.core.io.Resource> getStudentPhoto(@PathVariable String filename) {
        if (filename == null || !Paths.get(filename).getFileName().toString().startsWith("student_photo_")) {
            return ResponseEntity.notFound().build();
        }
        return serveUploadedFile(filename);
    }

    private ResponseEntity<org.springframework.core.io.Resource> serveUploadedFile(String filename) {
        try {
            Path filePath = resolveDocumentPath(filename);
            System.out.println("Looking for file at: " + filePath.toAbsolutePath());
            
            org.springframework.core.io.Resource resource = new org.springframework.core.io.UrlResource(filePath.toUri());
            
            if (resource.exists() && resource.isReadable()) {
                System.out.println("File found and readable: " + filename);
                return ResponseEntity.ok()
                        .header("Content-Disposition", "inline; filename=\"" + filename + "\"")
                        .body(resource);
            } else {
                System.out.println("File not found or not readable: " + filename);
                return ResponseEntity.notFound().build();
            }
        } catch (Exception e) {
            System.out.println("Error serving file: " + e.getMessage());
            e.printStackTrace();
            return ResponseEntity.notFound().build();
        }
    }

    @GetMapping("/test-document")
    public ResponseEntity<String> testDocument() {
        try {
            Path filePath = Paths.get("frontend/uploads/documents/test.txt");
            System.out.println("Test file path: " + filePath.toAbsolutePath());
            System.out.println("File exists: " + Files.exists(filePath));
            System.out.println("File readable: " + Files.isReadable(filePath));
            
            if (Files.exists(filePath)) {
                String content = Files.readString(filePath);
                return ResponseEntity.ok("File content: " + content);
            } else {
                return ResponseEntity.ok("Test file not found at: " + filePath.toAbsolutePath());
            }
        } catch (Exception e) {
            return ResponseEntity.ok("Error: " + e.getMessage());
        }
    }

    @PostMapping("/fix-document-paths")
    public ResponseEntity<String> fixDocumentPaths() {
        try {
            List<Student> students = studentService.getAllStudents();
            int fixedCount = 0;
            
            for (Student student : students) {
                if (student.getTenthClassDocument() != null && 
                    student.getTenthClassDocument().startsWith("uploads/documents/")) {
                    // Extract just the filename
                    String filename = student.getTenthClassDocument().substring("uploads/documents/".length());
                    student.setTenthClassDocument(filename);
                    studentService.updateStudent(student.getId(), student);
                    fixedCount++;
                }
            }
            
            return ResponseEntity.ok("Fixed " + fixedCount + " student document paths");
        } catch (Exception e) {
            return ResponseEntity.ok("Error fixing paths: " + e.getMessage());
        }
    }

    @GetMapping("/list-documents")
    public ResponseEntity<String> listDocuments() {
        try {
            Path documentsDir = Paths.get("frontend/uploads/documents/");
            System.out.println("Documents directory: " + documentsDir.toAbsolutePath());
            
            if (!Files.exists(documentsDir)) {
                return ResponseEntity.ok("Documents directory does not exist: " + documentsDir.toAbsolutePath());
            }
            
            StringBuilder result = new StringBuilder();
            result.append("Documents directory: ").append(documentsDir.toAbsolutePath()).append("\n");
            result.append("Files found:\n");
            
            Files.list(documentsDir).forEach(file -> {
                result.append("- ").append(file.getFileName()).append(" (").append(Files.isReadable(file) ? "readable" : "not readable").append(")\n");
            });
            
            // Also check students with documents
            List<Student> students = studentService.getAllStudents();
            result.append("\nStudents with documents:\n");
            for (Student student : students) {
                if (student.getTenthClassDocument() != null) {
                    result.append("- Student ID ").append(student.getId()).append(": ").append(student.getTenthClassDocument()).append("\n");
                }
            }
            
            return ResponseEntity.ok(result.toString());
        } catch (Exception e) {
            return ResponseEntity.ok("Error listing documents: " + e.getMessage());
        }
    }

    @PostMapping("/test-upload")
    public ResponseEntity<String> testUpload(@RequestParam("file") MultipartFile file) {
        try {
            System.out.println("Test upload received:");
            System.out.println("- Original filename: " + file.getOriginalFilename());
            System.out.println("- Size: " + file.getSize());
            System.out.println("- Content type: " + file.getContentType());
            
            if (file.isEmpty()) {
                return ResponseEntity.ok("File is empty");
            }
            
            String filename = saveDocument(file, "test");
            return ResponseEntity.ok("File uploaded successfully: " + filename);
        } catch (Exception e) {
            System.out.println("Test upload error: " + e.getMessage());
            e.printStackTrace();
            return ResponseEntity.ok("Upload failed: " + e.getMessage());
        }
    }

    @PostMapping("/cleanup-missing-documents")
    public ResponseEntity<String> cleanupMissingDocuments() {
        try {
            List<Student> students = studentService.getAllStudents();
            int cleanedCount = 0;
            
            for (Student student : students) {
                if (student.getTenthClassDocument() != null) {
                    Path filePath = Paths.get("frontend/uploads/documents/" + student.getTenthClassDocument());
                    if (!Files.exists(filePath)) {
                        System.out.println("Removing missing document reference for student " + student.getId() + ": " + student.getTenthClassDocument());
                        student.setTenthClassDocument(null);
                        studentService.updateStudent(student.getId(), student);
                        cleanedCount++;
                    }
                }
            }
            
            return ResponseEntity.ok("Cleaned up " + cleanedCount + " missing document references");
        } catch (Exception e) {
            return ResponseEntity.ok("Error cleaning up: " + e.getMessage());
        }
    }

    private String saveDocument(MultipartFile file, String documentType) throws IOException {
        // Resolve the upload directory once and use that exact path for the write.
        Path uploadDirectory = primaryDocumentsDirectory();
        Files.createDirectories(uploadDirectory);

        // Generate unique filename
        String originalFilename = file.getOriginalFilename();
        String fileExtension = "";
        if (originalFilename != null && originalFilename.contains(".")) {
            fileExtension = originalFilename.substring(originalFilename.lastIndexOf("."));
        }
        String uniqueFilename = documentType + "_" + UUID.randomUUID().toString() + fileExtension;
        
        // Save file
        Path filePath = uploadDirectory.resolve(uniqueFilename);
        file.transferTo(filePath);
        
        System.out.println("File saved successfully: " + filePath.toAbsolutePath());
        System.out.println("Returning filename: " + uniqueFilename);
        
        // Return just the filename for storage in database
        return uniqueFilename;
    }

    private Path primaryDocumentsDirectory() {
        String configuredUploadDir = System.getenv("UPLOAD_DIR");
        if (configuredUploadDir != null && !configuredUploadDir.isBlank()) {
            return Paths.get(configuredUploadDir, "documents").toAbsolutePath().normalize();
        }
        Path workingDirectory = Paths.get(System.getProperty("user.dir")).toAbsolutePath().normalize();
        Path backendDirectory = Files.exists(workingDirectory.resolve("backend/pom.xml"))
                ? workingDirectory.resolve("backend") : workingDirectory;
        return backendDirectory.resolve("data/uploads/documents").normalize();
    }

    private Path resolveDocumentPath(String filename) {
        String safeFilename = Paths.get(filename).getFileName().toString();
        Path workingDirectory = Paths.get(System.getProperty("user.dir")).toAbsolutePath().normalize();
        List<Path> candidates = List.of(
                primaryDocumentsDirectory().resolve(safeFilename),
                workingDirectory.resolve("frontend/uploads/documents").resolve(safeFilename),
                workingDirectory.resolve("backend/frontend/uploads/documents").resolve(safeFilename),
                workingDirectory.resolve("../frontend/uploads/documents").normalize().resolve(safeFilename));
        return candidates.stream().filter(Files::isRegularFile).findFirst().orElse(candidates.get(0));
    }
}
