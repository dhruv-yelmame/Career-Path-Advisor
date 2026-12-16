package com.career.config;

import com.career.entity.Role;
import com.career.entity.User;
import com.career.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DataInitializerTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Test
    @DisplayName("Should skip admin initialization when an ADMIN account already exists")
    void testInitializeData_SkipsWhenAdminAlreadyExists() throws Exception {
        DataInitializer initializer = new DataInitializer();
        ReflectionTestUtils.setField(initializer, "adminName", "Platform Admin");
        ReflectionTestUtils.setField(initializer, "adminEmail", "second-admin@example.com");
        ReflectionTestUtils.setField(initializer, "adminPassword", "StrongPass!123");

        when(userRepository.countByRole(Role.ADMIN)).thenReturn(1L);

        CommandLineRunner runner = initializer.initializeData(userRepository, passwordEncoder);
        runner.run();

        verify(userRepository, never()).save(any());
        verifyNoInteractions(passwordEncoder);
    }

    @Test
    @DisplayName("Should skip admin initialization when ADMIN_EMAIL or ADMIN_PASSWORD is blank")
    void testInitializeData_SkipsWhenNotConfigured() throws Exception {
        DataInitializer initializer = new DataInitializer();
        ReflectionTestUtils.setField(initializer, "adminName", "Administrator");
        ReflectionTestUtils.setField(initializer, "adminEmail", "");
        ReflectionTestUtils.setField(initializer, "adminPassword", "");

        when(userRepository.countByRole(Role.ADMIN)).thenReturn(0L);

        CommandLineRunner runner = initializer.initializeData(userRepository, passwordEncoder);
        runner.run();

        verify(userRepository, never()).save(any());
        verifyNoInteractions(passwordEncoder);
    }

    @Test
    @DisplayName("Should initialize admin account from configured properties when absent")
    void testInitializeData_CreatesAdminWhenConfigured() throws Exception {
        DataInitializer initializer = new DataInitializer();
        ReflectionTestUtils.setField(initializer, "adminName", "Platform Admin");
        ReflectionTestUtils.setField(initializer, "adminEmail", " Admin@Example.com ");
        ReflectionTestUtils.setField(initializer, "adminPassword", "StrongPass!123");

        when(userRepository.countByRole(Role.ADMIN)).thenReturn(0L);
        when(userRepository.existsByEmail("admin@example.com")).thenReturn(false);
        when(passwordEncoder.encode("StrongPass!123")).thenReturn("encoded-pass");

        CommandLineRunner runner = initializer.initializeData(userRepository, passwordEncoder);
        runner.run();

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());

        User saved = userCaptor.getValue();
        assertEquals("Platform Admin", saved.getName());
        assertEquals("admin@example.com", saved.getEmail());
        assertEquals("encoded-pass", saved.getPassword());
        assertEquals(Role.ADMIN, saved.getRole());
    }
}
