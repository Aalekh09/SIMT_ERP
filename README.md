# Saha Institute ERP - Full Stack Project

## Production deployment notes

### Backend (Render)
1. Create a new Web Service on Render using the backend folder.
2. Set the build command to:
   ```sh
   ./mvnw -DskipTests package
   ```
3. Set the start command to:
   ```sh
   java -jar target/student-management-0.0.1-SNAPSHOT.jar
   ```
4. Add these environment variables:
   - DATABASE_URL = your Neon PostgreSQL URL
   - DATABASE_USERNAME = your Neon username
   - DATABASE_PASSWORD = your Neon password
   - UPLOAD_DIR = /tmp/uploads
5. Deploy.

### Frontend (Vercel)
1. Import the frontend folder into Vercel.
2. Replace the placeholder backend URL in frontend/vercel.json with your Render backend URL.
3. Redeploy.

### Database migration
- The application uses Hibernate `ddl-auto=update`, so the tables will be created automatically on first startup against Neon.
- For an existing schema, migrate data separately after the initial deployment.

---

## Prerequisites
- Java 17+
- Maven (wrapper included)
- Node.js (optional, for local preview)

---

## Local run

### Backend
```sh
cd backend
./mvnw spring-boot:run
```

### Frontend
```sh
cd frontend
npx serve .
```
"# SIMT_ERP" 
