---
description: how to run the Kudos project
---

This workflow describes how to set up and run the Kudos project for local development.

### 1. Initial Setup
Install all dependencies and generate necessary code (Prisma, Protobuf).
```bash
make setup
```

### 2. Environment Configuration
Ensure `.env` is created and correctly configured.
```bash
cp .env.example .env
# Edit .env with your specific credentials
```

### 3. Database
Start the local PostgreSQL database (via Docker).
```bash
make db-up
```
*Note: If you have a local PostgreSQL running on 5432, you may need to stop it or change the port in `docker-compose.yml`.*

### 4. Running Services

#### Option A: Docker (Production-like)
Start all services in the background using Docker Compose.
```bash
docker-compose up -d
```

#### Option B: Development Mode (Hot Reload)
Run all backend services in development mode with hot reloading.
```bash
make dev
```

### 5. Frontend
Start the Next.js development server.
```bash
cd frontend
npm run dev
```

### 6. Verification
Check if services are healthy.
```bash
make health
```
