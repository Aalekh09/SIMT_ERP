package com.example.studentmanagement.service;

import java.util.List;
import java.util.Map;
import java.sql.Connection;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;

import com.example.studentmanagement.model.Student;
import com.example.studentmanagement.model.Batch;
import com.example.studentmanagement.model.Teacher;
import com.example.studentmanagement.repository.StudentRepository;
import com.example.studentmanagement.repository.BatchRepository;
import com.example.studentmanagement.repository.PaymentRepository;
import com.example.studentmanagement.repository.CertificateRepository;
import com.example.studentmanagement.repository.EnquiryRepository;
import com.example.studentmanagement.model.Payment;
import com.example.studentmanagement.repository.FeedbackRepository;

@Service
public class StudentService {

    @Autowired
    private StudentRepository studentRepository;

    @Autowired
    private PaymentRepository paymentRepository;

    @Autowired
    private CertificateRepository certificateRepository;

    @Autowired
    private EnquiryRepository enquiryRepository;

    @Autowired
    private FeedbackRepository feedbackRepository;

    @Autowired
    private BatchRepository batchRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Transactional
    public List<Student> getAllStudents() {
        List<Student> students = studentRepository.findAll();
        reconcileCompletionStatus(students);
        // Timing belongs to the assigned batch. Expose it on each student so
        // report tables and filters can use one consistent API response.
        Map<Long, Batch> batchByStudentId = new java.util.HashMap<>();
        batchRepository.findAllWithStudents().forEach(batch -> {
            batch.getStudents().forEach(student -> batchByStudentId.putIfAbsent(student.getId(), batch));
        });
        students.forEach(student -> {
            Batch batch = batchByStudentId.get(student.getId());
            if (batch == null) return;
            student.setTimingStartTime(batch.getStartTime());
            student.setTimingEndTime(batch.getEndTime());
        });
        students.sort(java.util.Comparator.comparing(Student::getId,
                java.util.Comparator.nullsLast(java.util.Comparator.reverseOrder())));
        return students;
    }

    public boolean studentCodeExists(String code) { return studentRepository.existsByStudentCode(code); }

    public Student getStudentById(Long id) {
        return studentRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Student not found with id: " + id));
    }

    public Student saveStudent(Student student) {
        if (student.getPhoneNumber() == null || student.getPhoneNumber().trim().isEmpty()) {
            throw new IllegalArgumentException("Student phone number is required");
        }
        boolean duplicatePhone = student.getId() == null
                ? studentRepository.existsByPhoneNumber(student.getPhoneNumber().trim())
                : studentRepository.existsByPhoneNumberAndIdNot(student.getPhoneNumber().trim(), student.getId());
        if (duplicatePhone) throw new IllegalArgumentException("A student with this phone number already exists");
        if (student.getTotalCourseFee() != null && student.getTotalCourseFee().signum() < 0) {
            throw new IllegalArgumentException("Total course fee cannot be negative");
        }
        // Ensure payment fields are properly initialized
        if (student.getPaidAmount() == null) {
            student.setPaidAmount(new java.math.BigDecimal("0.00"));
        }
        // Set admissionDate if not set
        if (student.getAdmissionDate() == null) {
            student.setAdmissionDate(java.time.LocalDate.now());
        }
        // Calculate remaining amount if total fee is set
        if (student.getTotalCourseFee() != null) {
            student.setRemainingAmount(
                student.getTotalCourseFee().subtract(student.getPaidAmount())
            );
        }
        return studentRepository.save(student);
    }

    @Transactional
    public void deleteStudent(Long id) {
        try {
            // First get the student to ensure it exists
            Student student = getStudentById(id);
            
            // Delete all related payments and receipts
            List<Payment> payments = paymentRepository.findByStudentId(id);
            for (Payment payment : payments) {
                paymentRepository.deleteById(payment.getId());
            }
            
            // Delete all related certificates
            certificateRepository.findByStudent(student).forEach(certificate -> {
                certificateRepository.deleteById(certificate.getId());
            });
            
            // Delete related enquiries and their feedback
            enquiryRepository.findAll().stream()
                .filter(enquiry -> student.getPhoneNumber().equals(enquiry.getPhoneNumber()))
                .forEach(enquiry -> {
                    // Delete feedback entries for this enquiry
                    feedbackRepository.findByEnquiryIdOrderByCreatedAtDesc(enquiry.getId())
                        .forEach(feedback -> feedbackRepository.deleteById(feedback.getId()));
                    // Delete the enquiry itself
                    enquiryRepository.deleteById(enquiry.getId());
                });
            
            // Finally delete the student
            studentRepository.deleteById(id);
        } catch (Exception e) {
            e.printStackTrace(); // Add this for debugging
            throw new RuntimeException("Error deleting student and related records: " + e.getMessage());
        }
    }

    // Method to update payment information
    public Student updatePayment(Long studentId, java.math.BigDecimal newPayment) {
        return studentRepository.findById(studentId)
            .map(student -> {
                java.math.BigDecimal currentPaid = student.getPaidAmount() != null ? 
                    student.getPaidAmount() : new java.math.BigDecimal("0.00");
                
                student.setPaidAmount(currentPaid.add(newPayment));
                
                if (student.getTotalCourseFee() != null) {
                    student.setRemainingAmount(
                        student.getTotalCourseFee().subtract(student.getPaidAmount())
                    );
                }
                
                return studentRepository.save(student);
            })
            .orElseThrow(() -> new RuntimeException("Student not found with id: " + studentId));
    }

    public Student createStudent(Student student) {
        try {
            return saveStudent(student);
        } catch (DataIntegrityViolationException exception) {
            if (!isStudentPrimaryKeyCollision(exception)) {
                throw exception;
            }

            // Existing databases can have an identity sequence behind MAX(id)
            // after a manual import/restore. Repair it and retry with a fresh ID.
            synchronizeStudentIdSequence();
            student.setId(null);
            return saveStudent(student);
        }
    }

    public void synchronizeStudentIdSequence() {
        try {
            String databaseName;
            try (Connection connection = java.util.Objects.requireNonNull(jdbcTemplate.getDataSource())
                    .getConnection()) {
                databaseName = connection.getMetaData().getDatabaseProductName();
            }
            if (!"PostgreSQL".equalsIgnoreCase(databaseName)) {
                return;
            }

            jdbcTemplate.queryForObject(
                    "SELECT setval(pg_get_serial_sequence('students', 'id'), "
                            + "COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM students",
                    Long.class);
        } catch (Exception exception) {
            throw new IllegalStateException("Unable to synchronize the student ID sequence", exception);
        }
    }

    private boolean isStudentPrimaryKeyCollision(Throwable exception) {
        Throwable cause = exception;
        while (cause != null) {
            String message = cause.getMessage();
            if (message != null && message.contains("students_pkey")
                    && message.toLowerCase().contains("duplicate key")) {
                return true;
            }
            cause = cause.getCause();
        }
        return false;
    }

    @Transactional
    public Student updateStudent(Long id, Student studentDetails) {
        Student student = getStudentById(id);
        student.setName(studentDetails.getName());
        student.setFatherName(studentDetails.getFatherName());
        student.setMotherName(studentDetails.getMotherName());
        student.setDob(studentDetails.getDob());
        student.setEmail(studentDetails.getEmail());
        student.setPhoneNumber(studentDetails.getPhoneNumber());
        student.setAddress(studentDetails.getAddress());
        student.setCourses(studentDetails.getCourses());
        student.setCourseDuration(studentDetails.getCourseDuration());
        if (studentDetails.getTotalCourseFee() != null && studentDetails.getTotalCourseFee().compareTo(student.getPaidAmount() == null ? java.math.BigDecimal.ZERO : student.getPaidAmount()) < 0) {
            throw new IllegalArgumentException("Total course fee cannot be lower than the amount already paid");
        }
        student.setTotalCourseFee(studentDetails.getTotalCourseFee());
        // Editing profile/course details must not erase the student's payment history.
        // saveStudent recalculates the remaining amount from the preserved paid amount.
        student.setAdmissionDate(studentDetails.getAdmissionDate());
        Student updatedStudent = saveStudent(student);
        reconcileCompletionStatus(List.of(updatedStudent));
        return updatedStudent;
    }

    @Transactional
    public Student updateCompletionStatus(Long id, boolean completed) {
        Student student = getStudentById(id);
        if (completed && (student.getRemainingAmount() == null
                || student.getRemainingAmount().signum() > 0)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT,
                    "Course completion is unavailable while course fees are pending");
        }
        student.setCompleted(completed);
        student.setCompletionDate(completed ? java.time.LocalDate.now() : null);
        student.setCompletionManuallySet(true);
        return studentRepository.save(student);
    }

    private boolean courseDurationExceeded(Student student, java.time.LocalDate today) {
        if (student.getAdmissionDate() == null || student.getCourseDuration() == null) return false;
        String duration = student.getCourseDuration().trim().toLowerCase();
        java.util.regex.Matcher matcher = java.util.regex.Pattern.compile("(\\d+)\\s*(day|week|month|year)").matcher(duration);
        if (!matcher.find()) return false;
        long amount = Long.parseLong(matcher.group(1));
        java.time.LocalDate expectedEnd = switch (matcher.group(2)) {
            case "day" -> student.getAdmissionDate().plusDays(amount);
            case "week" -> student.getAdmissionDate().plusWeeks(amount);
            case "year" -> student.getAdmissionDate().plusYears(amount);
            default -> student.getAdmissionDate().plusMonths(amount);
        };
        return !today.isBefore(expectedEnd);
    }

    private void reconcileCompletionStatus(List<Student> students) {
        java.time.LocalDate today = java.time.LocalDate.now();
        List<Student> changedStudents = new java.util.ArrayList<>();
        for (Student student : students) {
            boolean feesCleared = student.getRemainingAmount() != null
                    && student.getRemainingAmount().signum() <= 0;
            if (!feesCleared) {
                if (Boolean.TRUE.equals(student.getCompleted())) {
                    student.setCompleted(false);
                    student.setCompletionDate(null);
                    // Re-evaluate duration-based completion after the fees are cleared.
                    student.setCompletionManuallySet(false);
                    changedStudents.add(student);
                }
                continue;
            }
            if (!Boolean.TRUE.equals(student.getCompletionManuallySet())
                    && !Boolean.TRUE.equals(student.getCompleted())
                    && courseDurationExceeded(student, today)) {
                student.setCompleted(true);
                student.setCompletionDate(today);
                changedStudents.add(student);
            }
        }

        // Flush all completion status changes as one transactional batch. Saving
        // each student separately made the students/dashboard APIs time out on
        // a remote PostgreSQL database when many old records were imported.
        if (!changedStudents.isEmpty()) {
            studentRepository.saveAll(changedStudents);
        }
    }

    @Transactional
    public Student refreshCompletionStatus(Long studentId) {
        Student student = getStudentById(studentId);
        reconcileCompletionStatus(List.of(student));
        return student;
    }

    public Student updateStudentPhoto(Long id, String filename) {
        Student student = getStudentById(id);
        student.setPhoto(filename);
        return studentRepository.save(student);
    }

    public List<Student> searchStudents(String name, String email, String phone) {
        return studentRepository.findAll().stream()
                .filter(s -> (name == null || s.getName().toLowerCase().contains(name.toLowerCase()))
                        && (email == null || s.getEmail().toLowerCase().contains(email.toLowerCase()))
                        && (phone == null || s.getPhoneNumber().contains(phone)))
                .toList();
    }

    public List<Student> searchStudentsAdvanced(String query) {
        String q = query == null ? "" : query.trim().toLowerCase();
        if (q.isEmpty()) return getAllStudents();

        return studentRepository.findAll().stream()
                .filter(s -> {
                    String idStr = s.getId() == null ? "" : String.valueOf(s.getId());
                    String name = s.getName() == null ? "" : s.getName().toLowerCase();
                    String father = s.getFatherName() == null ? "" : s.getFatherName().toLowerCase();
                    String phone = s.getPhoneNumber() == null ? "" : s.getPhoneNumber();

                    // "roll no" is treated as the student id (e.g. 12)
                    return name.contains(q) || father.contains(q) || phone.contains(q) || idStr.contains(q);
                })
                .toList();
    }

    @Transactional
    public void assignStudentToBatch(Long studentId, Long batchId) {
        Student student = getStudentById(studentId);
        Batch batch = batchRepository.findById(batchId)
                .orElseThrow(() -> new RuntimeException("Batch not found with id: " + batchId));
        
        student.getBatches().add(batch);
        batch.getStudents().add(student);
        student.setTimingStartTime(batch.getStartTime());
        student.setTimingEndTime(batch.getEndTime());
        
        studentRepository.save(student);
        batchRepository.save(batch);
    }

    @Transactional
    public Student assignStudentToTeacher(Long studentId, Teacher teacher) {
        Student student = getStudentById(studentId);
        student.setTeacher(teacher);
        return studentRepository.save(student);
    }

    @Transactional
    public List<Student> assignStudentsToTeacher(List<Long> studentIds, Teacher teacher,
            java.time.LocalTime timingStartTime, java.time.LocalTime timingEndTime) {
        List<Student> assignedStudents = new java.util.ArrayList<>();
        for (Long studentId : new java.util.LinkedHashSet<>(studentIds)) {
            Student student = getStudentById(studentId);
            student.setTeacher(teacher);
            if (timingStartTime != null && timingEndTime != null) {
                student.setTimingStartTime(timingStartTime);
                student.setTimingEndTime(timingEndTime);
            }
            assignedStudents.add(student);
        }
        return studentRepository.saveAll(assignedStudents);
    }

    @Transactional
    public Student completeStudentForTeacher(Long studentId, Long teacherId) {
        Student student = getStudentById(studentId);
        if (student.getTeacher() == null || !teacherId.equals(student.getTeacher().getId())) {
            throw new org.springframework.security.access.AccessDeniedException(
                    "You can only complete students assigned to your account");
        }
        return updateCompletionStatus(studentId, true);
    }

    @Transactional
    public Student unassignStudentFromTeacher(Long studentId) {
        Student student = getStudentById(studentId);
        student.setTeacher(null);
        return studentRepository.save(student);
    }

    @Transactional
    public List<Student> getStudentsByTeacher(Teacher teacher) {
        List<Student> students = studentRepository.findByTeacher(teacher);
        reconcileCompletionStatus(students);
        return students;
    }
}
