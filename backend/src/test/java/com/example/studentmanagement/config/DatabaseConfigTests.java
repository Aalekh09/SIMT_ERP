package com.example.studentmanagement.config;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.jdbc.DataSourceProperties;

import com.zaxxer.hikari.HikariDataSource;

class DatabaseConfigTests {
    @Test
    void convertsPostgresUriAndExtractsEncodedCredentials() {
        DataSourceProperties properties = new DataSourceProperties();
        properties.setUsername("fallback-user");
        properties.setPassword("fallback-password");

        try (HikariDataSource dataSource = (HikariDataSource) new DatabaseConfig().dataSource(
                properties,
                "",
                "postgresql://db-user:p%2B%40ss%3Aword@db.example/neondb?sslmode=require&channel_binding=require")) {
            assertEquals("jdbc:postgresql://db.example/neondb?sslmode=require&channel_binding=require",
                    dataSource.getJdbcUrl());
            assertEquals("db-user", dataSource.getUsername());
            assertEquals("p+@ss:word", dataSource.getPassword());
        }
    }

    @Test
    void keepsJdbcUrlAndSeparateCredentials() {
        DataSourceProperties properties = new DataSourceProperties();
        properties.setUsername("configured-user");
        properties.setPassword("configured-password");

        try (HikariDataSource dataSource = (HikariDataSource) new DatabaseConfig().dataSource(
                properties,
                "jdbc:postgresql://db.example/neondb",
                "")) {
            assertEquals("jdbc:postgresql://db.example/neondb", dataSource.getJdbcUrl());
            assertEquals("configured-user", dataSource.getUsername());
            assertEquals("configured-password", dataSource.getPassword());
        }
    }

    @Test
    void databaseUrlTakesPrecedenceOverStaleJdbcDatabaseUrl() {
        DataSourceProperties properties = new DataSourceProperties();
        properties.setUsername("fallback-user");
        properties.setPassword("fallback-password");

        try (HikariDataSource dataSource = (HikariDataSource) new DatabaseConfig().dataSource(
                properties,
                "jdbc:postgresql://old.example/old_database",
                "postgresql://new-user:new-password@new.example/new_database?sslmode=require")) {
            assertEquals("jdbc:postgresql://new.example/new_database?sslmode=require",
                    dataSource.getJdbcUrl());
            assertEquals("new-user", dataSource.getUsername());
            assertEquals("new-password", dataSource.getPassword());
        }
    }
}
