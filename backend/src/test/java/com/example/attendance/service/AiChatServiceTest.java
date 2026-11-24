package com.example.attendance.service;

import com.example.attendance.dto.AiChatResponse;
import com.example.attendance.entity.Role;
import com.example.attendance.entity.User;
import com.example.attendance.repository.UserRepository;
import com.example.attendance.service.ai.AiGenerationRequest;
import com.example.attendance.service.ai.AiGenerationResult;
import com.example.attendance.service.ai.AiProvider;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AiChatServiceTest {

    @Mock
    private AiProvider aiProvider;

    @Mock
    private UserRepository userRepository;

    @Test
    void chatBuildsRoleScopedContextAndReturnsProviderResult() {
        User student = new User(
                7L,
                "Nguyễn Văn A",
                "student@example.com",
                "hash",
                Role.STUDENT);
        when(userRepository.findById(7L)).thenReturn(Optional.of(student));
        when(aiProvider.generate(org.mockito.ArgumentMatchers.any()))
                .thenReturn(new AiGenerationResult("Câu trả lời", "test-model", 25));

        AiChatService service = new AiChatService(
                aiProvider, userRepository, "test-model", 500);

        AiChatResponse response = service.chat("7", "  Cách điểm danh?  ");

        assertThat(response.getAnswer()).isEqualTo("Câu trả lời");
        assertThat(response.getModel()).isEqualTo("test-model");
        assertThat(response.getLatencyMs()).isEqualTo(25);

        ArgumentCaptor<AiGenerationRequest> captor =
                ArgumentCaptor.forClass(AiGenerationRequest.class);
        verify(aiProvider).generate(captor.capture());
        assertThat(captor.getValue().input())
                .contains("Nguyễn Văn A")
                .contains("STUDENT")
                .contains("Cách điểm danh?")
                .doesNotContain("student@example.com")
                .doesNotContain("hash");
        assertThat(captor.getValue().maxOutputTokens()).isEqualTo(500);
    }

    @Test
    void chatRejectsMalformedAuthenticatedUserId() {
        AiChatService service = new AiChatService(
                aiProvider, userRepository, "test-model", 500);

        assertThatThrownBy(() -> service.chat("not-a-number", "question"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("Invalid authenticated user id");
    }
}
