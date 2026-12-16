package com.career.security;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.*;

class JwtServiceTest {

    @Test
    @DisplayName("Should fail fast when JWT secret is missing or too short")
    void testInit_RejectsMissingOrShortSecret() {
        JwtService missingService = new JwtService();
        ReflectionTestUtils.setField(missingService, "secretKeyString", "");
        assertThrows(IllegalStateException.class, missingService::init);

        JwtService shortService = new JwtService();
        ReflectionTestUtils.setField(shortService, "secretKeyString", "too-short-secret");
        assertThrows(IllegalStateException.class, shortService::init);
    }

    @Test
    @DisplayName("Should generate and validate JWT token when valid secret is configured")
    void testGenerateAndValidateToken() {
        JwtService jwtService = new JwtService();
        ReflectionTestUtils.setField(jwtService, "secretKeyString",
                "test-only-jwt-signing-secret-key-minimum-64-characters-long-0000");
        ReflectionTestUtils.setField(jwtService, "expirationTime", 3600000L);
        jwtService.init();

        String token = jwtService.generateToken("user@example.com", "ADMIN");

        assertNotNull(token);
        assertTrue(jwtService.isTokenValid(token));
        assertEquals("user@example.com", jwtService.extractEmail(token));
        assertEquals("ADMIN", jwtService.extractRole(token));
    }
}
