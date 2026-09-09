package com.example.studentmanagement;

import static org.junit.jupiter.api.Assertions.*;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import com.example.studentmanagement.model.Payment;
import com.example.studentmanagement.model.Student;
import com.example.studentmanagement.repository.PaymentRepository;
import com.example.studentmanagement.repository.StudentRepository;
import com.example.studentmanagement.service.PaymentService;
import jakarta.persistence.EntityManager;

@org.springframework.boot.test.context.SpringBootTest(properties = {
    "spring.config.import=", "JDBC_DATABASE_URL=", "DATABASE_URL=",
    "spring.datasource.url=jdbc:h2:mem:paymentpersistence;MODE=PostgreSQL",
    "spring.datasource.username=sa", "spring.datasource.password=",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect"
})
@org.springframework.transaction.annotation.Transactional
class PaymentPersistenceTests {
    @Autowired PaymentService service;
    @Autowired StudentRepository students;
    @Autowired PaymentRepository payments;
    @Autowired EntityManager entityManager;

    @Test
    void deletionPersistsTheRestoredBalanceAndCannotBeRepeated() {
        Student student = student("Balance test");
        Payment payment = pay(student, 200);
        service.deletePayment(payment.getId());
        entityManager.flush();
        entityManager.clear();
        Student stored = students.findById(student.getId()).orElseThrow();
        assertEquals(0, stored.getPaidAmount().compareTo(BigDecimal.ZERO));
        assertEquals(0, stored.getRemainingAmount().compareTo(new BigDecimal("1000")));
        assertFalse(payments.existsById(payment.getId()));
        assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> service.deletePayment(payment.getId()));
    }

    @Test
    void paginationSearchesAllRowsAndKeepsNewestFirst() {
        Student student = student("Pagination student");
        pay(student, 100);
        Payment newest = pay(student, 150);
        var first = service.getPaymentPage(0, 1, "PAGINATION");
        assertEquals(2, first.getTotalElements());
        assertEquals(1, first.getContent().size());
        assertEquals(newest.getId(), first.getContent().get(0).getId());
        assertEquals(1, service.getPaymentPage(1, 1, "Pagination").getContent().size());
        assertEquals(0, service.getPaymentPage(0, 10, "No match").getTotalElements());
    }

    private Student student(String name) {
        Student student = new Student();
        student.setName(name);
        student.setTotalCourseFee(new BigDecimal("1000"));
        student.setPaidAmount(BigDecimal.ZERO);
        student.setRemainingAmount(new BigDecimal("1000"));
        return students.saveAndFlush(student);
    }

    private Payment pay(Student student, double amount) {
        Payment payment = new Payment();
        payment.setStudent(student);
        payment.setAmount(amount);
        return service.createPayment(payment);
    }
}
