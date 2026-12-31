package com.example.studentmanagement;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MvcResult;

import com.example.studentmanagement.repository.StudentRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

@SpringBootTest(properties = {
        "spring.config.import=", "JDBC_DATABASE_URL=", "DATABASE_URL=",
        "spring.datasource.url=jdbc:h2:mem:authorizationtest;MODE=PostgreSQL",
        "spring.datasource.driverClassName=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect"
})
@AutoConfigureMockMvc
class AuthenticationAuthorizationTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private StudentRepository studentsRepository;

    @Test
    void idCardApplicationReviewAllowsCrossOriginPatchPreflight() throws Exception {
        mockMvc.perform(options("/api/admin/id-card-applications/15/status")
                        .header("Origin", "https://erp.sahaedu.in")
                        .header("Access-Control-Request-Method", "PATCH")
                        .header("Access-Control-Request-Headers", "content-type"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "*"));
    }

    @Test
    void adminAndStudentRolesAreIsolated() throws Exception {
        mockMvc.perform(get("/api/students")).andExpect(status().isUnauthorized());

        String adminToken = login("admin", "Admin@12345", "ADMIN");
        mockMvc.perform(get("/api/students").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/student/me/profile").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/student/me/certificate-application").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/certificate-applications").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        String studentToken = login("STU0001", "15-05-2005", "STUDENT");
        mockMvc.perform(get("/api/student/me/profile").header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.studentId").value("STU0001"));
        mockMvc.perform(get("/api/students").header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/certificate-applications").header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void invalidCredentialsAreRejected() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"loginId\":\"admin\",\"password\":\"wrong\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void studentCanSubmitIdCardApplicationAndAdminCanReviewIt() throws Exception {
        String studentToken = login("STU0001", "15-05-2005", "STUDENT");
        String adminToken = login("admin", "Admin@12345", "ADMIN");
        byte[] photoBytes = new byte[] { 1, 2, 3, 4 };
        MockMultipartFile photo = new MockMultipartFile("photo", "student.jpg", "image/jpeg", photoBytes);

        MvcResult submitted = mockMvc.perform(multipart("/api/student/me/id-card-application")
                        .file(photo)
                        .param("name", "Student Applicant")
                        .param("fathersName", "Parent Applicant")
                        .param("dateOfBirth", "2005-05-15")
                        .param("phoneNumber", "+91 9876543210")
                        .param("address", "Test address")
                        .param("batchTime", "09:00 - 11:00")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.batchTime").value("09:00 - 11:00"))
                .andReturn();
        long applicationId = objectMapper.readTree(submitted.getResponse().getContentAsString())
                .get("id").asLong();

        mockMvc.perform(multipart("/api/student/me/id-card-application")
                        .file(photo)
                        .param("name", "Student Applicant")
                        .param("fathersName", "Parent Applicant")
                        .param("dateOfBirth", "2005-05-15")
                        .param("phoneNumber", "+91 9876543210")
                        .param("address", "Test address")
                        .param("batchTime", "09:00 - 11:00")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isConflict());

        mockMvc.perform(get("/api/admin/id-card-applications")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/student/me/id-card-application")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/id-card-applications/" + applicationId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Student Applicant"))
                .andExpect(jsonPath("$.fathersName").value("Parent Applicant"))
                .andExpect(jsonPath("$.address").value("Test address"));
        mockMvc.perform(get("/api/admin/id-card-applications/" + applicationId + "/photo")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/jpeg"))
                .andExpect(content().bytes(photoBytes));

        mockMvc.perform(patch("/api/admin/id-card-applications/" + applicationId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"APPROVED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"));
        mockMvc.perform(get("/api/student/me/id-card-application")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"));
    }

    @Test
    void existingAdminAccountsAreMigratedToJwtLogin() throws Exception {
        login("aalekh", "0001", "ADMIN");
        login("saha", "1994", "ADMIN");
    }

    @Test
    void teachersCanOnlyViewAndCompleteTheirAssignedStudents() throws Exception {
        String adminToken = login("admin", "Admin@12345", "ADMIN");
        long teacherId = createTeacher(adminToken, "teacher-a@example.test");
        long secondTeacherId = createTeacher(adminToken, "teacher-b@example.test");

        JsonNode students = objectMapper.readTree(mockMvc.perform(get("/api/students")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        long studentId = students.get(0).get("id").asLong();
        mockMvc.perform(post("/api/teachers/" + teacherId + "/students")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new Assignment(List.of(studentId)))))
                .andExpect(status().isOk());

        String teacherToken = login("teacher-a@example.test", "TeacherPass123", "TEACHER");
        mockMvc.perform(get("/api/teacher/me/students").header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(studentId));
        mockMvc.perform(get("/api/teacher/me/students/" + studentId + "/ledger")
                        .header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/teachers").header("Authorization", "Bearer " + teacherToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/teacher/me/students/" + studentId + "/complete")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"completed\":true}"))
                .andExpect(status().isConflict());
        var student = studentsRepository.findById(studentId).orElseThrow();
        student.setPaidAmount(student.getTotalCourseFee());
        student.setRemainingAmount(BigDecimal.ZERO);
        studentsRepository.saveAndFlush(student);
        mockMvc.perform(patch("/api/teacher/me/students/" + studentId + "/complete")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"completed\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completed").value(true));

        String otherTeacherToken = login("teacher-b@example.test", "TeacherPass123", "TEACHER");
        mockMvc.perform(patch("/api/teacher/me/students/" + studentId + "/complete")
                        .header("Authorization", "Bearer " + otherTeacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"completed\":true}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/students/" + studentId + "/complete")
                        .header("Authorization", "Bearer " + teacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"completed\":false}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/teacher/me/students/" + studentId + "/ledger")
                        .header("Authorization", "Bearer " + otherTeacherToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/students/" + studentId + "/complete")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"completed\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completed").value(false));
        mockMvc.perform(patch("/api/students/" + studentId + "/complete")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"completed\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completed").value(true));
        mockMvc.perform(get("/api/teacher/me/students").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());
    }

    private long createTeacher(String adminToken, String email) throws Exception {
        String response = mockMvc.perform(post("/api/teachers")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Test Teacher\",\"email\":\"" + email
                                + "\",\"phone\":\"9876543210\",\"subject\":\"DCA\","
                                + "\"status\":\"ACTIVE\",\"password\":\"TeacherPass123\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return objectMapper.readTree(response).get("id").asLong();
    }

    private String login(String loginId, String password, String expectedRole) throws Exception {
        String response = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new Login(loginId, password))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value(expectedRole))
                .andReturn().getResponse().getContentAsString();
        JsonNode json = objectMapper.readTree(response);
        return json.get("accessToken").asText();
    }

    private record Login(String loginId, String password) {}
    private record Assignment(List<Long> studentIds) {}
}
