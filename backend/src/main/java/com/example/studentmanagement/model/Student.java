package com.example.studentmanagement.model;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.HashSet;
import java.util.Set;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.Table;

@Entity
@Table(name = "students")
@JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
public class Student {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String studentCode;
    private String name;
    private String fatherName;
    private String motherName;
    private String dob;
    private String email;
    private String phoneNumber;
    private String address;
    private String courses;
    
    // New fields
    private String courseDuration; // e.g., "3 months", "6 months"
    private BigDecimal totalCourseFee;
    private BigDecimal paidAmount;
    private BigDecimal remainingAmount;

    private LocalDate admissionDate;
    
    // Document upload field
    private String tenthClassDocument; // Path to uploaded 10th class document
    private String photo;

    // Link to Enquiry if student was added from an enquiry
    private Long enquiryId;

    // Timing (no batch system for timing; stored per student)
    private LocalTime timingStartTime;
    private LocalTime timingEndTime;

    // Status to track if student has completed the course
    private Boolean completed;
    private LocalDate completionDate;
    private Boolean completionManuallySet;

    // Direct teacher assignment (student stays unassigned until explicitly assigned)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "teacher_id")
    @JsonIgnore
    private Teacher teacher;

    // Many-to-Many relationship with Batch
    @ManyToMany
    @JoinTable(
        name = "student_batch",
        joinColumns = @JoinColumn(name = "student_id"),
        inverseJoinColumns = @JoinColumn(name = "batch_id")
    )
    @JsonIgnore
    private Set<Batch> batches = new HashSet<>();

    // Getters and Setters
    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getStudentCode() { return studentCode; }
    public void setStudentCode(String studentCode) { this.studentCode = studentCode; }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getFatherName() {
        return fatherName;
    }

    public void setFatherName(String fatherName) {
        this.fatherName = fatherName;
    }

    public String getMotherName() {
        return motherName;
    }

    public void setMotherName(String motherName) {
        this.motherName = motherName;
    }

    public String getDob() {
        return dob;
    }

    public void setDob(String dob) {
        this.dob = dob;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPhoneNumber() {
        return phoneNumber;
    }

    public void setPhoneNumber(String phoneNumber) {
        this.phoneNumber = phoneNumber;
    }

    public String getAddress() {
        return address;
    }

    public void setAddress(String address) {
        this.address = address;
    }

    public String getCourses() {
        return courses;
    }

    public void setCourses(String courses) {
        this.courses = courses;
    }

    public String getCourseDuration() {
        return courseDuration;
    }

    public void setCourseDuration(String courseDuration) {
        this.courseDuration = courseDuration;
    }

    public BigDecimal getTotalCourseFee() {
        return totalCourseFee;
    }

    public void setTotalCourseFee(BigDecimal totalCourseFee) {
        this.totalCourseFee = totalCourseFee;
    }

    public BigDecimal getPaidAmount() {
        return paidAmount;
    }

    public void setPaidAmount(BigDecimal paidAmount) {
        this.paidAmount = paidAmount;
    }

    public BigDecimal getRemainingAmount() {
        return remainingAmount;
    }

    public void setRemainingAmount(BigDecimal remainingAmount) {
        this.remainingAmount = remainingAmount;
    }

    public LocalDate getAdmissionDate() {
        return admissionDate;
    }

    public void setAdmissionDate(LocalDate admissionDate) {
        this.admissionDate = admissionDate;
    }

    public Long getEnquiryId() {
        return enquiryId;
    }

    public void setEnquiryId(Long enquiryId) {
        this.enquiryId = enquiryId;
    }

    public String getTenthClassDocument() {
        return tenthClassDocument;
    }

    public void setTenthClassDocument(String tenthClassDocument) {
        this.tenthClassDocument = tenthClassDocument;
    }

    public String getPhoto() { return photo; }
    public void setPhoto(String photo) { this.photo = photo; }

    public Set<Batch> getBatches() {
        return batches;
    }

    public void setBatches(Set<Batch> batches) {
        this.batches = batches;
    }

    public LocalTime getTimingStartTime() {
        return timingStartTime;
    }

    public void setTimingStartTime(LocalTime timingStartTime) {
        this.timingStartTime = timingStartTime;
    }

    public LocalTime getTimingEndTime() {
        return timingEndTime;
    }

    public void setTimingEndTime(LocalTime timingEndTime) {
        this.timingEndTime = timingEndTime;
    }

    public Boolean getCompleted() {
        return completed;
    }

    public void setCompleted(Boolean completed) {
        this.completed = completed;
    }

    public LocalDate getCompletionDate() { return completionDate; }
    public void setCompletionDate(LocalDate completionDate) { this.completionDate = completionDate; }
    public Boolean getCompletionManuallySet() { return completionManuallySet; }
    public void setCompletionManuallySet(Boolean completionManuallySet) { this.completionManuallySet = completionManuallySet; }

    public Teacher getTeacher() {
        return teacher;
    }

    public void setTeacher(Teacher teacher) {
        this.teacher = teacher;
    }
}
