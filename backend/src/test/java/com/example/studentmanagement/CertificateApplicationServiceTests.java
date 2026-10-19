package com.example.studentmanagement;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.example.studentmanagement.model.CertificateApplication;
import com.example.studentmanagement.model.Student;
import com.example.studentmanagement.repository.CertificateApplicationRepository;
import com.example.studentmanagement.repository.CertificateRepository;
import com.example.studentmanagement.service.CertificateApplicationService;

@ExtendWith(MockitoExtension.class)
class CertificateApplicationServiceTests {
    @Mock private CertificateApplicationRepository applicationRepository;
    @Mock private CertificateRepository certificateRepository;
    @InjectMocks private CertificateApplicationService service;

    @Test
    void rejectsApplicationsUntilTheAdminBalanceIsExactlyZero() {
        Student student = studentWithBalance("0.01");
        assertEquals(false, service.getStudentStatus(student).eligible());
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.submit(student, "Name", "Father", "Mother", "2000-01-01", "1234567890",
                        "Address", photo(), marksheet()));
        assertEquals(HttpStatus.FORBIDDEN, error.getStatusCode());
        verify(applicationRepository, never()).save(any());
    }

    @Test
    void storesRequiredDetailsAndUploadedDocumentsForEligibleStudents() {
        Student student = studentWithBalance("0.00");
        when(applicationRepository.findFirstByStudentIdAndStatusOrderBySubmittedAtDesc(7L, "PENDING"))
                .thenReturn(Optional.empty());
        when(applicationRepository.save(any(CertificateApplication.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        service.submit(student, " Student Name ", "Father", "Mother", "2000-01-01", "1234567890",
                "Manually entered address", photo(), marksheet());

        ArgumentCaptor<CertificateApplication> saved = ArgumentCaptor.forClass(CertificateApplication.class);
        verify(applicationRepository).save(saved.capture());
        assertEquals("PENDING", saved.getValue().getStatus());
        assertEquals("Student Name", saved.getValue().getStudentName());
        assertEquals("Manually entered address", saved.getValue().getAddress());
        assertEquals("data:image/png;base64,cGhvdG8=", saved.getValue().getPhotoData());
        assertEquals("data:application/pdf;base64,bWFya3NoZWV0", saved.getValue().getMarksheetData());
        assertEquals("application/pdf", saved.getValue().getMarksheetContentType());
    }

    @Test
    void preventsMultiplePendingApplicationsForTheSameStudent() {
        Student student = studentWithBalance("0");
        when(applicationRepository.findFirstByStudentIdAndStatusOrderBySubmittedAtDesc(7L, "PENDING"))
                .thenReturn(Optional.of(new CertificateApplication()));

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.submit(student, "Name", "Father", "Mother", "2000-01-01", "1234567890",
                        "Address", photo(), marksheet()));

        assertEquals(HttpStatus.CONFLICT, error.getStatusCode());
        verify(applicationRepository, never()).save(any());
    }

    private static Student studentWithBalance(String balance) {
        Student student = new Student();
        student.setId(7L);
        student.setRemainingAmount(new BigDecimal(balance));
        return student;
    }

    private static MockMultipartFile photo() {
        return new MockMultipartFile("photo", "photo.png", "image/png", "photo".getBytes());
    }

    private static MockMultipartFile marksheet() {
        return new MockMultipartFile("marksheet", "marksheet.pdf", "application/pdf", "marksheet".getBytes());
    }
}
