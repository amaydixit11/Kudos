# User Service Deployment Guide

## Local Development

### Prerequisites
- Node.js 20+
- PostgreSQL 15+
- npm or yarn

### Setup Steps

1. **Clone and Install**
```bash
cd backend/node/user-service
npm install
```

2. **Configure Environment**
```bash
cp .env.example .env
# Edit .env with your configuration
```

3. **Generate Prisma Client**
```bash
npm run prisma:generate
```

4. **Start Development Server**
```bash
npm run dev
```

Server runs on `http://localhost:4002`

---

## Docker Deployment

### Build Image

```bash
docker build -t kudos-user-service:latest .
```

### Run Container

```bash
docker run -d \
  --name user-service \
  -p 4002:4002 \
  -e DATABASE_URL="postgresql://user:pass@host:5432/kudos" \
  -e JWT_SECRET="your-secret" \
  -e AWS_ACCESS_KEY_ID="your-key" \
  -e AWS_SECRET_ACCESS_KEY="your-secret" \
  -e S3_BUCKET_NAME="kudos-avatars" \
  kudos-user-service:latest
```

### Docker Compose

```yaml
version: '3.9'

services:
  user-service:
    build: ./backend/node/user-service
    ports:
      - "4002:4002"
    environment:
      - NODE_ENV=production
      - PORT=4002
      - DATABASE_URL=${DATABASE_URL}
      - JWT_SECRET=${JWT_SECRET}
      - AWS_REGION=${AWS_REGION}
      - AWS_ACCESS_KEY_ID=${AWS_ACCESS_KEY_ID}
      - AWS_SECRET_ACCESS_KEY=${AWS_SECRET_ACCESS_KEY}
      - S3_BUCKET_NAME=${S3_BUCKET_NAME}
      - S3_ENDPOINT=${S3_ENDPOINT}
    depends_on:
      - postgres
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "wget", "--quiet", "--tries=1", "--spider", "http://localhost:4002/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s

  postgres:
    image: postgres:15
    environment:
      - POSTGRES_DB=kudos
      - POSTGRES_USER=postgres
      - POSTGRES_PASSWORD=${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"

volumes:
  postgres_data:
```

---

## Railway Deployment

### 1. Install Railway CLI

```bash
npm install -g @railway/cli
railway login
```

### 2. Create Project

```bash
railway init
railway link
```

### 3. Add PostgreSQL

```bash
railway add postgresql
```

### 4. Set Environment Variables

```bash
railway variables set JWT_SECRET=your-secret-key
railway variables set AWS_ACCESS_KEY_ID=your-key
railway variables set AWS_SECRET_ACCESS_KEY=your-secret
railway variables set S3_BUCKET_NAME=kudos-avatars
railway variables set NODE_ENV=production
```

### 5. Deploy

```bash
railway up
```

### 6. Get URL

```bash
railway domain
```

---

## AWS ECS Deployment

### 1. Create ECR Repository

```bash
aws ecr create-repository --repository-name kudos-user-service
```

### 2. Build and Push Image

```bash
# Get login token
aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com

# Build
docker build -t kudos-user-service .

# Tag
docker tag kudos-user-service:latest YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/kudos-user-service:latest

# Push
docker push YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/kudos-user-service:latest
```

### 3. Create Task Definition

```json
{
  "family": "kudos-user-service",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "256",
  "memory": "512",
  "containerDefinitions": [
    {
      "name": "user-service",
      "image": "YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/kudos-user-service:latest",
      "portMappings": [
        {
          "containerPort": 4002,
          "protocol": "tcp"
        }
      ],
      "environment": [
        {
          "name": "NODE_ENV",
          "value": "production"
        },
        {
          "name": "PORT",
          "value": "4002"
        }
      ],
      "secrets": [
        {
          "name": "DATABASE_URL",
          "valueFrom": "arn:aws:secretsmanager:us-east-1:ACCOUNT_ID:secret:kudos/db-url"
        },
        {
          "name": "JWT_SECRET",
          "valueFrom": "arn:aws:secretsmanager:us-east-1:ACCOUNT_ID:secret:kudos/jwt-secret"
        }
      ],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/kudos-user-service",
          "awslogs-region": "us-east-1",
          "awslogs-stream-prefix": "ecs"
        }
      }
    }
  ]
}
```

### 4. Create ECS Service

```bash
aws ecs create-service \
  --cluster kudos-cluster \
  --service-name user-service \
  --task-definition kudos-user-service \
  --desired-count 2 \
  --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[subnet-xxx],securityGroups=[sg-xxx],assignPublicIp=ENABLED}"
```

---

## Kubernetes Deployment

### Deployment YAML

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: user-service
  namespace: kudos
spec:
  replicas: 3
  selector:
    matchLabels:
      app: user-service
  template:
    metadata:
      labels:
        app: user-service
    spec:
      containers:
      - name: user-service
        image: kudos-user-service:latest
        ports:
        - containerPort: 4002
        env:
        - name: NODE_ENV
          value: "production"
        - name: PORT
          value: "4002"
        - name: DATABASE_URL
          valueFrom:
            secretKeyRef:
              name: kudos-secrets
              key: database-url
        - name: JWT_SECRET
          valueFrom:
            secretKeyRef:
              name: kudos-secrets
              key: jwt-secret
        resources:
          requests:
            memory: "256Mi"
            cpu: "250m"
          limits:
            memory: "512Mi"
            cpu: "500m"
        livenessProbe:
          httpGet:
            path: /health
            port: 4002
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health
            port: 4002
          initialDelaySeconds: 5
          periodSeconds: 5
---
apiVersion: v1
kind: Service
metadata:
  name: user-service
  namespace: kudos
spec:
  selector:
    app: user-service
  ports:
  - protocol: TCP
    port: 80
    targetPort: 4002
  type: ClusterIP
```

---

## Environment Variables Checklist

### Required
- ✅ `DATABASE_URL` - PostgreSQL connection string
- ✅ `JWT_SECRET` - Must match auth-service
- ✅ `PORT` - Default: 4002

### Optional (for avatar uploads)
- ⚠️ `AWS_REGION` - Default: us-east-1
- ⚠️ `AWS_ACCESS_KEY_ID` - S3/R2 access key
- ⚠️ `AWS_SECRET_ACCESS_KEY` - S3/R2 secret key
- ⚠️ `S3_BUCKET_NAME` - Bucket for avatars
- ⚠️ `S3_ENDPOINT` - For Cloudflare R2
- ⚠️ `CDN_URL` - Custom domain for avatars

### Performance
- 📊 `MAX_AVATAR_SIZE_MB` - Default: 5
- 📊 `RATE_LIMIT_WINDOW_MS` - Default: 900000 (15 min)
- 📊 `RATE_LIMIT_MAX_REQUESTS` - Default: 100

---

## Post-Deployment Checklist

### 1. Health Check
```bash
curl https://your-domain.com/health
```

Expected response:
```json
{
  "status": "ok",
  "service": "user-service",
  "timestamp": "2025-01-01T00:00:00.000Z",
  "uptime": 123.456
}
```

### 2. Database Connection
- Verify Prisma can connect
- Check migrations are applied
- Test query performance

### 3. S3/R2 Configuration
- Test avatar upload
- Verify public URLs work
- Check CDN caching

### 4. Authentication
- Verify JWT validation works
- Test with auth-service tokens
- Check token expiration handling

### 5. Monitoring
- Set up error tracking (Sentry)
- Configure log aggregation
- Enable metrics collection
- Set up alerts for errors

---

## Scaling Guidelines

### Horizontal Scaling
- **Light load**: 1-2 instances
- **Medium load**: 3-5 instances
- **Heavy load**: 5+ instances with load balancer

### Resource Allocation
```yaml
Minimum:
  CPU: 0.25 cores
  Memory: 256MB

Recommended:
  CPU: 0.5 cores
  Memory: 512MB

Heavy Load:
  CPU: 1 core
  Memory: 1GB
```

### Database Connection Pooling
```typescript
// In production, increase pool size
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL,
    },
  },
  // Connection pool settings
  pool: {
    min: 2,
    max: 10,
    acquireTimeoutMillis: 30000,
  },
});
```

---

## Monitoring & Logging

### Health Metrics to Track
- Request rate (req/sec)
- Response time (p50, p95, p99)
- Error rate (%)
- CPU usage
- Memory usage
- Database connection pool usage

### Log Levels
```typescript
// Development
log: ['query', 'info', 'warn', 'error']

// Production
log: ['error']
```
<!-- 
### Example Prometheus Metrics

```typescript
import { register, Counter, Histogram } from 'prom-client';

// Request counter
const httpRequestsTotal = new Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status'],
});

// Response time histogram
const httpRequestDuration = new Histogram({
  name: 'http_request_ -->