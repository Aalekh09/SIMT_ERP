package com.example.studentmanagement.config;

import javax.sql.DataSource;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.jdbc.DataSourceProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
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

}
