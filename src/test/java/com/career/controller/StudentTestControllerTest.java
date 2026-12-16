package com.career.controller;

import com.career.entity.AttemptStatus;
import com.career.entity.Role;
import com.career.entity.TestAttempt;
import com.career.entity.User;
import com.career.repository.QuestionOptionRepository;
import com.career.repository.TestAttemptRepository;
import com.career.repository.TestQuestionRepository;
import com.career.repository.UserRepository;
import com.career.service.TestAttemptService;
import com.career.service.TestService;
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

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class StudentTestControllerTest {

    @Mock
    private TestService testService;

    @Mock
    private TestAttemptService testAttemptService;

    @Mock
    private TestQuestionRepository testQuestionRepository;

    @Mock
    private QuestionOptionRepository questionOptionRepository;

    @Mock
    private TestAttemptRepository testAttemptRepository;

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private StudentTestController studentTestController;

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
    @DisplayName("getMyCompletedTestIds should exclude IN_PROGRESS attempts and return only COMPLETED/AUTO_SUBMITTED test IDs")
    void testGetMyCompletedTestIds_FiltersOutInProgress() {
        com.career.entity.Test t1 = com.career.entity.Test.builder().id(10L).testName("Active Completed").active(true).build();
        com.career.entity.Test t2 = com.career.entity.Test.builder().id(20L).testName("Started Not Submitted").active(true).build();
        com.career.entity.Test t3 = com.career.entity.Test.builder().id(30L).testName("Auto Submitted").active(false).build();

        TestAttempt completed = TestAttempt.builder().id(100L).student(student).test(t1).status(AttemptStatus.COMPLETED).build();
        TestAttempt inProgress = TestAttempt.builder().id(101L).student(student).test(t2).status(AttemptStatus.IN_PROGRESS).build();
        TestAttempt autoSubmitted = TestAttempt.builder().id(102L).student(student).test(t3).status(AttemptStatus.AUTO_SUBMITTED).build();
        TestAttempt duplicateCompleted = TestAttempt.builder().id(103L).student(student).test(t1).status(AttemptStatus.COMPLETED).build();

        when(testAttemptRepository.findByStudentIdOrderByStartedAtDesc(1L))
                .thenReturn(List.of(duplicateCompleted, autoSubmitted, inProgress, completed));

        ResponseEntity<List<Long>> response = studentTestController.getMyCompletedTestIds();

        assertEquals(200, response.getStatusCode().value());
        assertNotNull(response.getBody());
        assertEquals(List.of(10L, 30L), response.getBody());
        assertFalse(response.getBody().contains(20L));
    }

    @Test
    @DisplayName("canAttemptTest should return false for inactive tests and true for active tests")
    void testCanAttemptTest() {
        when(testAttemptService.canAttemptTest(1L, 10L)).thenReturn(true);
        when(testAttemptService.canAttemptTest(1L, 20L)).thenReturn(false);

        ResponseEntity<Boolean> activeRes = studentTestController.canAttemptTest(10L, 1L);
        ResponseEntity<Boolean> inactiveRes = studentTestController.canAttemptTest(20L, 1L);

        assertEquals(Boolean.TRUE, activeRes.getBody());
        assertEquals(Boolean.FALSE, inactiveRes.getBody());
    }
}
