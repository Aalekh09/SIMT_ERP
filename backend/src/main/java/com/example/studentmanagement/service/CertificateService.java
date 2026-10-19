package com.example.studentmanagement.service;

import com.example.studentmanagement.model.Certificate;
import com.example.studentmanagement.model.Student;
import com.example.studentmanagement.repository.CertificateRepository;
import com.example.studentmanagement.repository.StudentRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Service
public class CertificateService {

    @Autowired
    private CertificateRepository certificateRepository;

    @Autowired
    private StudentRepository studentRepository;

    @Autowired
    private org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;
    @Autowired
    private org.springframework.transaction.PlatformTransactionManager transactionManager;
    @Autowired
    private ActivityService activityService;

    public List<Certificate> getAllCertificates() {
        return certificateRepository.findAll();
    }

    public org.springframework.data.domain.Page<Certificate> getCertificatePage(int page, int size,
            String search, String status) {
        return certificateRepository.searchCertificates(
                search == null ? "" : search.trim().toLowerCase(java.util.Locale.ROOT),
                status == null ? "" : status.trim().toLowerCase(java.util.Locale.ROOT),
                org.springframework.data.domain.PageRequest.of(Math.max(0, page),
                        Math.max(1, Math.min(100, size)),
                        org.springframework.data.domain.Sort.by(
                                org.springframework.data.domain.Sort.Direction.DESC, "issueDate", "id")));
    }

    public Optional<Certificate> getCertificateById(Long id) {
        return certificateRepository.findById(id);
    }

    public Certificate createCertificate(Certificate certificate) {
        try {
            // Set default status if not provided
            if (certificate.getStatus() == null) {
                certificate.setStatus("Active");
            }
            
            // Ensure required fields are not null
            if (certificate.getType() == null || certificate.getType().trim().isEmpty()) {
                certificate.setType("Certificate");
            }
            
            // Ensure issue date is set
            if (certificate.getIssueDate() == null) {
                certificate.setIssueDate(LocalDate.now());
            }
            if (certificate.getRegistrationNumber() != null && !certificate.getRegistrationNumber().trim().isEmpty()
                    && certificateRepository.existsByRegistrationNumberIgnoreCase(certificate.getRegistrationNumber().trim())) {
                throw new IllegalArgumentException("A certificate with this registration number already exists");
            }
            
            // Explicitly set student to null if not provided (for standalone certificates)
            if (certificate.getStudent() == null) {
                certificate.setStudent(null);
            }
            
            System.out.println("About to save certificate with type: " + certificate.getType());
            System.out.println("Status: " + certificate.getStatus());
            System.out.println("Issue date: " + certificate.getIssueDate());
            System.out.println("Registration number: " + certificate.getRegistrationNumber());
            System.out.println("Student: " + (certificate.getStudent() != null ? certificate.getStudent().getId() : "null"));
            System.out.println("Student name: " + certificate.getStudentName());
            
            // Note: We're not linking to existing students since registration number
            // is not a field in the Student entity. The certificate will be created
            // with the registration number stored in the certificate itself.
            
            Certificate savedCertificate;
            try {
                savedCertificate = certificateRepository.saveAndFlush(certificate);
            } catch (org.springframework.dao.DataIntegrityViolationException failure) {
                Throwable cause = failure;
                boolean collision = false;
                while (cause != null) {
                    String message = cause.getMessage();
                    collision |= message != null && message.contains("certificates_pkey") && message.contains("duplicate key");
                    cause = cause.getCause();
                }
                if (!collision) throw failure;
                new org.springframework.transaction.support.TransactionTemplate(transactionManager).execute(status -> {
                    jdbcTemplate.execute("LOCK TABLE certificates IN EXCLUSIVE MODE");
                    jdbcTemplate.queryForObject("SELECT setval(pg_get_serial_sequence('certificates', 'id'), COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM certificates", Long.class);
                    return null;
                });
                certificate.setId(null);
                savedCertificate = certificateRepository.saveAndFlush(certificate);
            }
            System.out.println("Certificate saved successfully with ID: " + savedCertificate.getId());
            activityService.record("certificate", "Certificate generated", "CERT-" + savedCertificate.getId() + " issued for " + savedCertificate.getStudentName() + ".");
            return savedCertificate;
        } catch (Exception e) {
            System.err.println("Error in CertificateService.createCertificate: " + e.getMessage());
            e.printStackTrace();
            throw e;
        }
    }

    public Certificate updateCertificate(Long id, Certificate certificateDetails) {
        Optional<Certificate> certificate = certificateRepository.findById(id);
        if (certificate.isPresent()) {
            Certificate existingCertificate = certificate.get();
            existingCertificate.setType(certificateDetails.getType());
            existingCertificate.setIssueDate(certificateDetails.getIssueDate());
            existingCertificate.setValidUntil(certificateDetails.getValidUntil());
            existingCertificate.setRemarks(certificateDetails.getRemarks());
            existingCertificate.setStatus(certificateDetails.getStatus());
            
            // Update new fields
            existingCertificate.setStudentName(certificateDetails.getStudentName());
            existingCertificate.setRegistrationNumber(certificateDetails.getRegistrationNumber());
            existingCertificate.setRollNumber(certificateDetails.getRollNumber());
            existingCertificate.setExamRollNumber(certificateDetails.getExamRollNumber());
            existingCertificate.setCourseDuration(certificateDetails.getCourseDuration());
            existingCertificate.setPerformance(certificateDetails.getPerformance());
            existingCertificate.setGrade(certificateDetails.getGrade());
            existingCertificate.setIssueSession(certificateDetails.getIssueSession());
            existingCertificate.setIssueDay(certificateDetails.getIssueDay());
            existingCertificate.setIssueMonth(certificateDetails.getIssueMonth());
            existingCertificate.setIssueYear(certificateDetails.getIssueYear());
            existingCertificate.setFathersName(certificateDetails.getFathersName());
            existingCertificate.setMothersName(certificateDetails.getMothersName());
            existingCertificate.setDateOfBirth(certificateDetails.getDateOfBirth());
            if (certificateDetails.getSubjectRowsJson() != null) {
                existingCertificate.setSubjectRowsJson(certificateDetails.getSubjectRowsJson());
            }
            if (certificateDetails.getPhotoData() != null) {
                existingCertificate.setPhotoData(certificateDetails.getPhotoData());
            }
            
            return certificateRepository.save(existingCertificate);
        }
        return null;
    }

    public void deleteCertificate(Long id) {
        certificateRepository.deleteById(id);
    }

    public List<Certificate> getCertificatesByStudentId(Long studentId) {
        Optional<Student> student = studentRepository.findById(studentId);
        return student.map(certificateRepository::findByStudent).orElse(List.of());
    }
}
