package com.example.attendance.controller;

import com.example.attendance.entity.Role;
import com.example.attendance.entity.User;
import com.example.attendance.repository.UserRepository;
import com.example.attendance.security.InternalApiKeyFilter;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class InternalAiContextControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Test
    void rejectsRequestWithoutValidInternalApiKey() throws Exception {
        mockMvc.perform(get("/internal/ai/attendance-context").param("userId", "1"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/internal/ai/attendance-context")
                        .param("userId", "1")
                        .header(InternalApiKeyFilter.INTERNAL_API_KEY_HEADER, "wrong-key"))
                .andExpect(status().isForbidden());
    }

    @Test
    void returnsAttendanceContextWhenInternalApiKeyIsValid() throws Exception {
        User student = userRepository.findByEmail("internal.test.student@iuh.edu.vn")
                .orElseGet(() -> {
                    User u = new User();
                    u.setEmail("internal.test.student@iuh.edu.vn");
                    u.setName("Internal Test Student");
                    u.setPasswordHash("encoded-pass");
                    u.setRole(Role.STUDENT);
                    return userRepository.save(u);
                });

        mockMvc.perform(get("/internal/ai/attendance-context")
                        .param("userId", String.valueOf(student.getId()))
                        .header(InternalApiKeyFilter.INTERNAL_API_KEY_HEADER, "local-internal-dev-key"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(String.valueOf(student.getId())))
                .andExpect(jsonPath("$.role").value("STUDENT"))
                .andExpect(jsonPath("$.fullName").value("Internal Test Student"))
                .andExpect(jsonPath("$.contextText").isString());
    }
}
