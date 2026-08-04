# Build stage
FROM maven:3.9.9-eclipse-temurin-17 AS builder
WORKDIR /app

# Copy backend Maven wrapper and metadata
COPY backend/mvnw .
COPY backend/.mvn .mvn
COPY backend/pom.xml .
RUN chmod +x mvnw
RUN ./mvnw -B -q -Dmaven.repo.local=/root/.m2/repository dependency:go-offline

# Copy backend source and build
COPY backend/src ./src
RUN ./mvnw -B -q -Dmaven.repo.local=/root/.m2/repository package -DskipTests

# Runtime stage
FROM eclipse-temurin:17-jre-jammy
WORKDIR /app
COPY --from=builder /app/target/student-management-0.0.1-SNAPSHOT.jar ./app.jar

EXPOSE 10000
ENV JAVA_OPTS=""
CMD ["sh", "-c", "java $JAVA_OPTS -jar /app/app.jar"]
