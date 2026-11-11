package com.example.studentmanagement;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import javax.sql.DataSource;

import org.junit.jupiter.api.Test;
import org.springframework.boot.ApplicationArguments;
import org.springframework.jdbc.core.JdbcTemplate;

import java.sql.Connection;
import java.sql.DatabaseMetaData;

import com.example.studentmanagement.config.AppUserRoleSchemaMigration;

import static org.mockito.Mockito.mock;

class AppUserRoleSchemaMigrationTests {
    @Test
    void updatesPostgresRoleConstraintToAllowTeachers() throws Exception {
        DataSource dataSource = mock(DataSource.class);
        JdbcTemplate jdbcTemplate = mock(JdbcTemplate.class);
        Connection connection = mock(Connection.class);
        DatabaseMetaData metadata = mock(DatabaseMetaData.class);
        when(dataSource.getConnection()).thenReturn(connection);
        when(connection.getMetaData()).thenReturn(metadata);
        when(metadata.getDatabaseProductName()).thenReturn("PostgreSQL");

        new AppUserRoleSchemaMigration(dataSource, jdbcTemplate).run(mock(ApplicationArguments.class));

        verify(jdbcTemplate).execute("""
                ALTER TABLE app_users
                    DROP CONSTRAINT IF EXISTS app_users_role_check,
                    ADD CONSTRAINT app_users_role_check
                        CHECK (role IN ('ADMIN', 'STUDENT', 'TEACHER'))
                """);
    }

    @Test
    void leavesNonPostgresSchemaAlone() throws Exception {
        DataSource dataSource = mock(DataSource.class);
        JdbcTemplate jdbcTemplate = mock(JdbcTemplate.class);
        Connection connection = mock(Connection.class);
        DatabaseMetaData metadata = mock(DatabaseMetaData.class);
        when(dataSource.getConnection()).thenReturn(connection);
        when(connection.getMetaData()).thenReturn(metadata);
        when(metadata.getDatabaseProductName()).thenReturn("H2");

        new AppUserRoleSchemaMigration(dataSource, jdbcTemplate).run(mock(ApplicationArguments.class));

        org.mockito.Mockito.verifyNoInteractions(jdbcTemplate);
    }
}
