package com.career.controller;

import com.career.entity.AttemptStatus;
import com.career.entity.Role;
import com.career.entity.User;
import com.career.repository.TestAttemptRepository;
import com.career.repository.TestRepository;
import com.career.repository.UserRepository;
import com.career.service.CareerPathService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class StudentProfileControllerTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private TestRepository testRepository;

    @Mock
    private TestAttemptRepository testAttemptRepository;

    @Mock
    private CareerPathService careerPathService;

    @Mock
    private PasswordEncoder passwordEncoder;

    @InjectMocks
    private StudentProfileController studentProfileController;

    private User student;

    @BeforeEach
    void setUp() {
        student = User.builder()
                .id(1L)
                .name("Alex Smith")
                .email("alex@example.com")
                .role(Role.STUDENT)
                .build();
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(student, null, List.of())
        );
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("getStudentStats should return active, inactive, total, and completed test counts")
    void testGetStudentStats() {
        when(testRepository.countByActiveTrue()).thenReturn(3L);
        when(testRepository.countByActiveFalse()).thenReturn(2L);
        when(testRepository.count()).thenReturn(5L);
        when(testAttemptRepository.countByStudentId(1L)).thenReturn(4L);
        when(testAttemptRepository.countByStudentIdAndStatus(1L, AttemptStatus.COMPLETED)).thenReturn(2L);
        when(testAttemptRepository.countByStudentIdAndStatus(1L, AttemptStatus.AUTO_SUBMITTED)).thenReturn(1L);
        when(careerPathService.getAllCareerPaths()).thenReturn(List.of());

        ResponseEntity<Map<String, Object>> response = studentProfileController.getStudentStats(null);

        assertEquals(200, response.getStatusCode().value());
        Map<String, Object> body = response.getBody();
        assertNotNull(body);
        assertEquals(3L, body.get("availableTests"));
        assertEquals(3L, body.get("activeTests"));
        assertEquals(2L, body.get("inactiveTests"));
        assertEquals(5L, body.get("totalTests"));
        assertEquals(4L, body.get("attemptedTests"));
        assertEquals(3L, body.get("completedTests"));
    }
}
