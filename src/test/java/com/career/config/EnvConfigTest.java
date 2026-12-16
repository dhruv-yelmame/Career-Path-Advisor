package com.career.config;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.env.OriginTrackedMapPropertySource;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.support.PropertiesLoaderUtils;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;

import static org.junit.jupiter.api.Assertions.*;

class EnvConfigTest {

    @Test
    @DisplayName("Local .env file in properties format parses JDBC URLs with '=' and '&' accurately")
    void testDotEnvPropertiesParsing(@TempDir Path tempDir) throws Exception {
        Path envFile = tempDir.resolve(".env");
        Files.writeString(envFile,
                "# Comment line\n" +
                "DB_URL=jdbc:mysql://localhost:3306/career_path_adviser?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC\n" +
                "DB_USERNAME=local_user\n" +
                "DB_PASSWORD=local_pass\n" +
                "JWT_SECRET=sample-test-jwt-secret-key-at-least-32-characters-long\n"
        );

        Properties props = PropertiesLoaderUtils.loadProperties(new FileSystemResource(envFile));
        assertEquals(
                "jdbc:mysql://localhost:3306/career_path_adviser?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC",
                props.getProperty("DB_URL")
        );
        assertEquals("local_user", props.getProperty("DB_USERNAME"));
        assertEquals("local_pass", props.getProperty("DB_PASSWORD"));
        assertEquals("sample-test-jwt-secret-key-at-least-32-characters-long", props.getProperty("JWT_SECRET"));

        ConfigurableEnvironment env = new StandardEnvironment();
        env.getPropertySources().addFirst(new OriginTrackedMapPropertySource("dotenv", props));
        assertEquals("local_pass", env.resolvePlaceholders("${DB_PASSWORD}"));
    }
}
