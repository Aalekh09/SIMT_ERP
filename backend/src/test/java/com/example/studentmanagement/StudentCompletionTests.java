package com.example.studentmanagement;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.LocalDate;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.example.studentmanagement.model.Student;
import com.example.studentmanagement.repository.StudentRepository;
import com.example.studentmanagement.service.StudentService;

import jakarta.persistence.EntityManager;

@SpringBootTest(properties = {
        "spring.config.import=", "JDBC_DATABASE_URL=", "DATABASE_URL=",
        "spring.datasource.url=jdbc:h2:mem:studentcompletion;MODE=PostgreSQL",
        "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect"
})
@Transactional
class StudentCompletionTests {
    @Autowired private StudentService studentService;
    @Autowired private StudentRepository students;
    @Autowired private EntityManager entityManager;

    @Test
    void unpaidFeesPreventCompletionUntilTheBalanceIsCleared() {
        Student student = new Student();
        student.setName("Expired course with outstanding fees");
        student.setTotalCourseFee(new BigDecimal("3000"));
        student.setPaidAmount(BigDecimal.ZERO);
        student.setRemainingAmount(new BigDecimal("3000"));
        student.setAdmissionDate(LocalDate.now().minusMonths(3));
        student.setCourseDuration("2 Months");
        student.setCompleted(true);
        student.setCompletionDate(LocalDate.now().minusDays(1));
        student.setCompletionManuallySet(false);
        student = students.saveAndFlush(student);

        Long studentId = student.getId();
        assertThrows(ResponseStatusException.class,
                () -> studentService.updateCompletionStatus(studentId, true));

        Student withFeesDue = studentService.refreshCompletionStatus(studentId);
        assertFalse(withFeesDue.getCompleted());
        assertTrue(withFeesDue.getCompletionDate() == null);

        withFeesDue.setPaidAmount(withFeesDue.getTotalCourseFee());
        withFeesDue.setRemainingAmount(BigDecimal.ZERO);
        students.saveAndFlush(withFeesDue);

        Student feesCleared = studentService.refreshCompletionStatus(studentId);
        assertTrue(feesCleared.getCompleted());
    }
}
