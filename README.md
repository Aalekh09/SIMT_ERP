# Saha Institute ERP - Full Stack Project

## Production deployment notes

### Backend (Render / Docker)
1. Create a new Web Service on Render using the backend folder.
2. Set the service type to Docker.
3. Render will build with `Dockerfile` from the backend root.
4. Add these environment variables:
   - `PORT` = `10000`
   - `DATABASE_URL` = your Neon PostgreSQL URL
   - `JDBC_DATABASE_URL` = optional override if you already have `jdbc:postgresql://...`
   - `DATABASE_USERNAME` = your Neon username
   - `DATABASE_PASSWORD` = your Neon password
   - `UPLOAD_DIR` = `/tmp/uploads`
5. Deploy.

#### Docker locally
```sh
cd backend
docker build -t saha-erp-backend .
docker run -p 10000:10000 \
  -e DATABASE_URL="postgresql://<user>:<pass>@<host>/<db>?sslmode=require&channel_binding=require" \
  -e DATABASE_USERNAME="<user>" \
  -e DATABASE_PASSWORD="<pass>" \
  -e UPLOAD_DIR="/tmp/uploads" \
  saha-erp-backend
```

#### Notes
- The app now accepts both `DATABASE_URL` and `JDBC_DATABASE_URL`.
- If `DATABASE_URL` is provided as `postgresql://...`, the app will prefix `jdbc:` automatically.
- Render Docker uses `Dockerfile` and a Java 17 runtime image.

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
