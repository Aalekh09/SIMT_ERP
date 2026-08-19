package com.example.studentmanagement.config;

import javax.sql.DataSource;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.jdbc.DataSourceProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.util.StringUtils;

@Configuration
public class DatabaseConfig {

    @Bean
    @Primary
    public DataSource dataSource(DataSourceProperties properties,
            @Value("${JDBC_DATABASE_URL:}") String jdbcDatabaseUrl,
            @Value("${DATABASE_URL:}") String databaseUrl) {

        String url = StringUtils.hasText(jdbcDatabaseUrl)
                ? jdbcDatabaseUrl
                : StringUtils.hasText(databaseUrl)
                        ? prefixJdbcUrl(databaseUrl)
                        : properties.getUrl();

        if (!StringUtils.hasText(url)) {
            url = "jdbc:postgresql://localhost:5432/studentdb";
        }

        properties.setUrl(url);
        return properties.initializeDataSourceBuilder().build();
    }

    private String prefixJdbcUrl(String url) {
        if (url.startsWith("jdbc:")) {
            return url;
        }
        return "jdbc:" + url;
    }

    /**
     * Keeps older installations compatible with fields introduced after the
     * students table was originally created. IF NOT EXISTS is supported by
     * both PostgreSQL (production) and H2 (local/tests).
     */
    @Bean
    @Order(Ordered.HIGHEST_PRECEDENCE)
    ApplicationRunner studentSchemaCompatibilityMigration(JdbcTemplate jdbcTemplate) {
        return args -> {
            jdbcTemplate.execute("ALTER TABLE students ADD COLUMN IF NOT EXISTS student_code VARCHAR(255)");
            jdbcTemplate.execute("ALTER TABLE students ADD COLUMN IF NOT EXISTS photo VARCHAR(255)");
            jdbcTemplate.execute("ALTER TABLE students ADD COLUMN IF NOT EXISTS timing_start_time TIME");
            jdbcTemplate.execute("ALTER TABLE students ADD COLUMN IF NOT EXISTS timing_end_time TIME");
        };
    }
}
