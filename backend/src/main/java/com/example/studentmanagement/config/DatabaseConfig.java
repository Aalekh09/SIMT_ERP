package com.example.studentmanagement.config;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;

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

        String configuredUrl = StringUtils.hasText(databaseUrl)
                ? databaseUrl
                : StringUtils.hasText(jdbcDatabaseUrl)
                        ? jdbcDatabaseUrl
                        : properties.getUrl();

        if (!StringUtils.hasText(configuredUrl)) {
            configuredUrl = "jdbc:postgresql://localhost:5432/studentdb";
        }

        properties.setUrl(normalizeDatabaseUrl(configuredUrl, properties));
        return properties.initializeDataSourceBuilder().build();
    }

    private String normalizeDatabaseUrl(String url, DataSourceProperties properties) {
        if (url.startsWith("jdbc:")) {
            return url;
        }

        if (!url.startsWith("postgresql://") && !url.startsWith("postgres://")) {
            return "jdbc:" + url;
        }

        URI uri;
        try {
            uri = URI.create(url);
        } catch (IllegalArgumentException exception) {
            throw new IllegalArgumentException("Invalid PostgreSQL connection URL", exception);
        }

        String authority = uri.getRawAuthority();
        if (authority == null || uri.getHost() == null) {
            throw new IllegalArgumentException("PostgreSQL connection URL must include a host");
        }

        String userInfo = uri.getRawUserInfo();
        if (userInfo != null) {
            int separator = userInfo.indexOf(':');
            String username = separator < 0 ? userInfo : userInfo.substring(0, separator);
            if (!StringUtils.hasText(username)) {
                throw new IllegalArgumentException("PostgreSQL connection URL must include a username");
            }
            properties.setUsername(decodeUriComponent(username));
            if (separator >= 0) {
                properties.setPassword(decodeUriComponent(userInfo.substring(separator + 1)));
            }
            authority = authority.substring(authority.lastIndexOf('@') + 1);
        }

        StringBuilder jdbcUrl = new StringBuilder("jdbc:postgresql://").append(authority);
        if (uri.getRawPath() != null) {
            jdbcUrl.append(uri.getRawPath());
        }
        if (uri.getRawQuery() != null) {
            jdbcUrl.append('?').append(uri.getRawQuery());
        }
        return jdbcUrl.toString();
    }

    private String decodeUriComponent(String value) {
        try {
            return URLDecoder.decode(value.replace("+", "%2B"), StandardCharsets.UTF_8);
        } catch (IllegalArgumentException exception) {
            throw new IllegalArgumentException("Invalid percent-encoding in PostgreSQL connection credentials",
                    exception);
        }
    }

}
