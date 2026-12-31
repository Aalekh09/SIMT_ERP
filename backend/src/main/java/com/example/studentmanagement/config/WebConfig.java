package com.example.studentmanagement.config;

import java.nio.file.Paths;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/**")
                .allowedOrigins("*")
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                .allowedHeaders("*")
                .maxAge(3600);
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/**")
                .addResourceLocations("classpath:/static/");

        String uploadBaseDir = System.getenv("UPLOAD_DIR");
        if (uploadBaseDir == null || uploadBaseDir.isBlank()) {
            uploadBaseDir = System.getProperty("user.dir") + "/frontend/uploads";
        }

        // Add resource handler for uploaded documents
        registry.addResourceHandler("/uploads/documents/**")
                .addResourceLocations("file:" + Paths.get(uploadBaseDir, "documents").toString() + "/");

        // Add resource handler for certificate PDFs
        registry.addResourceHandler("/uploads/certificates/**")
                .addResourceLocations("file:" + Paths.get(uploadBaseDir, "certificates").toString() + "/");
    }
} 