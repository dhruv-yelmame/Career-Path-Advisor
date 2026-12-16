package com.career.config;

import com.career.entity.Role;
import com.career.entity.User;
import com.career.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class DataInitializer {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    @Value("${app.admin.name:Administrator}")
    private String adminName;

    @Value("${app.admin.email:}")
    private String adminEmail;

    @Value("${app.admin.password:}")
    private String adminPassword;

    @Bean
    CommandLineRunner initializeData(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder) {

        return args -> {
            if (userRepository.countByRole(Role.ADMIN) > 0) {
                log.debug("Admin account already exists; skipping default Admin initialization.");
                return;
            }

            if (adminEmail == null || adminEmail.isBlank() || adminPassword == null || adminPassword.isBlank()) {
                log.info("Skipping default Admin initialization: ADMIN_EMAIL or ADMIN_PASSWORD not configured.");
                return;
            }

            String normalizedEmail = adminEmail.trim().toLowerCase();
            String resolvedName = (adminName != null && !adminName.isBlank()) ? adminName.trim() : "Administrator";

            if (!userRepository.existsByEmail(normalizedEmail)) {
                User admin = User.builder()
                        .name(resolvedName)
                        .email(normalizedEmail)
                        .password(passwordEncoder.encode(adminPassword))
                        .role(Role.ADMIN)
                        .build();

                userRepository.save(admin);
                log.info("Default Admin account initialized: {}", normalizedEmail);
            }
        };
    }
}
