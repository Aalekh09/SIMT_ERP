package com.example.studentmanagement;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import com.example.studentmanagement.model.Certificate;
import com.example.studentmanagement.repository.CertificateRepository;
import com.example.studentmanagement.repository.StudentRepository;
import com.example.studentmanagement.service.CertificateService;
import com.example.studentmanagement.service.ActivityService;
import java.util.Optional;

@ExtendWith(MockitoExtension.class)
class CertificateRecoveryTests {
    @Mock CertificateRepository certificateRepository;
    @Mock StudentRepository studentRepository;
    @Mock JdbcTemplate jdbcTemplate;
    @Mock PlatformTransactionManager transactionManager;
    @Mock ActivityService activityService;
    @InjectMocks CertificateService service;

    @Test
    void retriesTheReportedPrimaryKeyCollisionOnce() {
        Certificate certificate = new Certificate();
        when(certificateRepository.saveAndFlush(certificate))
            .thenThrow(new DataIntegrityViolationException("duplicate key violates certificates_pkey"))
            .thenReturn(certificate);
        assertSame(certificate, service.createCertificate(certificate));
        verify(jdbcTemplate).execute("LOCK TABLE certificates IN EXCLUSIVE MODE");
        verify(certificateRepository, times(2)).saveAndFlush(certificate);
    }

    @Test
    void unrelatedConstraintFailuresDoNotChangeTheSequence() {
        Certificate certificate = new Certificate();
        when(certificateRepository.saveAndFlush(certificate))
            .thenThrow(new DataIntegrityViolationException("not null constraint"));
        assertThrows(DataIntegrityViolationException.class, () -> service.createCertificate(certificate));
        verifyNoInteractions(jdbcTemplate, transactionManager);
        verify(certificateRepository).saveAndFlush(certificate);
    }

    @Test
    void updatesSubjectRowsWithoutClearingAnExistingPhoto() {
        Certificate existing = new Certificate();
        existing.setPhotoData("data:image/png;base64,photo");
        Certificate update = new Certificate();
        update.setSubjectRowsJson("[{\"subject\":\"Math\"}]");
        when(certificateRepository.findById(7L)).thenReturn(Optional.of(existing));
        when(certificateRepository.save(existing)).thenReturn(existing);

        Certificate saved = service.updateCertificate(7L, update);

        assertSame(existing, saved);
        assertEquals("data:image/png;base64,photo", saved.getPhotoData());
        assertEquals("[{\"subject\":\"Math\"}]", saved.getSubjectRowsJson());
        verify(certificateRepository).save(existing);
    }

    @Test
    void acceptsPhotoDataOnWriteButDoesNotIncludeItInCertificateResponses() throws Exception {
        ObjectMapper objectMapper = new ObjectMapper();
        String photoData = "data:image/png;base64,photo";
        Certificate certificate = objectMapper.readValue(
            "{\"photoData\":\"" + photoData + "\"}", Certificate.class);

        assertEquals(photoData, certificate.getPhotoData());
        assertFalse(objectMapper.writeValueAsString(certificate).contains(photoData));
    }
}
