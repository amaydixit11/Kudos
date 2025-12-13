# API Gateway

Central routing and request proxying service for the Kudos platform. Routes HTTP requests to Node.js services and gRPC requests to Go services.

## 🚀 Features

- ✅ **Request Routing** — Centralized API routing to all backend services
- ✅ **gRPC Integration** — Connects to Token and Feed services
- ✅ **HTTP Proxying** — Forwards requests to Auth, User, and Content services
- ✅ **Rate Limiting** — Configurable request throttling
- ✅ **JWT Validation** — Authentication middleware
- ✅ **CORS Support** — Cross-origin request handling
- ✅ **Health Checks** — Service availability monitoring
- ✅ **Request Logging** — Comprehensive request/response logging

## 📁 Project Structure

```
api-gateway/
├── src/
│   ├── grpc/
│   │   ├── tokenClient.ts     # Token service gRPC client
│   │   └── feedClient.ts      # Feed service gRPC client
│   ├── middleware/
│   │   ├── auth.middleware.ts # JWT validation
│   │   ├── error.middleware.ts # Error handling
│   │   ├── rateLimit.middleware.ts # Rate limiting
│   │   └── requestId.middleware.ts # Request tracking
│   ├── routes/
│   │   ├── token.routes.ts    # Token economy routes
│   │   ├── feed.routes.ts     # Feed routes
│   │   └── proxy.routes.ts    # HTTP proxy routes
│   ├── types/                 # TypeScript types
│   ├── utils/
│   │   └── logger.ts          # Logging utilities
│   ├── app.ts                 # Express app setup
│   └── server.ts              # Server entry point
├── proto/
│   ├── token.proto            # Token service protobuf
│   └── feed.proto             # Feed service protobuf
├── Dockerfile                 # Container build
├── package.json
└── .env.example
```

## 🛠️ Setup

### Prerequisites

- Node.js 18+
- Running backend services (Auth, User, Content, Token, Feed)

### Installation

```bash
# 1. Install dependencies
npm install

# 2. Copy environment file
cp .env.example .env

# 3. Edit .env with your settings
# Configure service URLs and JWT secret

# 4. Run development server
npm run dev
```

Server runs on `http://localhost:8080`

### Environment Variables

```bash
# Server
PORT=8080
NODE_ENV=development

# JWT (must match auth-service)
JWT_SECRET="your-jwt-secret"

# gRPC Services
TOKEN_SERVICE_HOST=localhost:50051
FEED_SERVICE_HOST=localhost:50052

# HTTP Services
AUTH_SERVICE_URL=http://localhost:4000
USER_SERVICE_URL=http://localhost:4002
CONTENT_SERVICE_URL=http://localhost:4001

# Timeouts
GRPC_TIMEOUT=10000
HTTP_TIMEOUT=30000

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000  # 15 minutes
RATE_LIMIT_MAX_REQUESTS=100  # Per window

# CORS
CORS_ORIGIN=*
```

---

## 🏗️ Architecture

```
┌──────────────────────────────────────────────────────────────────────────┐
│                              API Gateway                                  │
│                             Port 8080                                     │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐     │
│  │   Request   │  │    JWT      │  │    Rate     │  │   Error     │     │
│  │   Logger    │─▶│   Validate  │─▶│   Limiter   │─▶│   Handler   │     │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘     │
│                                                                          │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │                         Route Handlers                              │ │
│  ├────────────────────────────────────────────────────────────────────┤ │
│  │                                                                     │ │
│  │   /api/v1/tokens/*  ──────▶  Token Routes (gRPC)                   │ │
│  │   /api/v1/feed/*    ──────▶  Feed Routes (gRPC)                    │ │
│  │   /api/v1/auth/*    ──────▶  Auth Service Proxy (HTTP)             │ │
│  │   /api/v1/pages/*   ──────▶  User Service Proxy (HTTP)             │ │
│  │   /api/v1/posts/*   ──────▶  Content Service Proxy (HTTP)          │ │
│  │                                                                     │ │
│  └────────────────────────────────────────────────────────────────────┘ │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘
         │                              │
         │ gRPC                         │ HTTP
         ▼                              ▼
┌─────────────────┐            ┌─────────────────┐
│  Token Service  │            │   Auth Service  │
│    :50051       │            │     :4000       │
├─────────────────┤            ├─────────────────┤
│  Feed Service   │            │   User Service  │
│    :50052       │            │     :4002       │
└─────────────────┘            ├─────────────────┤
                               │Content Service  │
                               │     :4001       │
                               └─────────────────┘
```

---

## 📡 API Endpoints

### Health & Monitoring

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Full health check with service status |
| GET | `/healthz` | Liveness probe (K8s) |
| GET | `/ready` | Readiness probe (K8s) |

### Token Economy (gRPC → Token Service)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/v1/tokens/balance` | Required | Get token balance |
| POST | `/api/v1/tokens/spend` | Required | Spend tokens on content |
| POST | `/api/v1/tokens/unlike` | Required | Unlike and refund tokens |
| GET | `/api/v1/tokens/transactions` | Required | Transaction history |
| GET | `/api/v1/tokens/comment-cost` | Required | Check comment cost |
| POST | `/api/v1/tokens/charge-comment` | Required | Charge for comment |

### Feed (gRPC → Feed Service)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/v1/feed/global` | Optional | Global MLFQ feed |
| GET | `/api/v1/feed/personalized` | Required | Personalized feed |
| GET | `/api/v1/feed/trending` | Optional | Trending posts |

### Authentication (Proxy → Auth Service)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/v1/auth/send-otp` | Public | Send OTP |
| POST | `/api/v1/auth/verify-otp` | Public | Verify OTP & login |
| POST | `/api/v1/auth/refresh` | Public | Refresh tokens |
| GET | `/api/v1/auth/me` | Required | Current user |

### Users (Proxy → User Service)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/v1/pages` | Required | Create profile |
| GET | `/api/v1/pages/me` | Required | Get own profile |
| PATCH | `/api/v1/pages/me` | Required | Update profile |
| POST | `/api/v1/pages/me/avatar` | Required | Upload avatar |
| GET | `/api/v1/pages/:username` | Optional | Get profile by username |
| GET | `/api/v1/pages/search` | Public | Search users |
| GET | `/api/v1/pages/check-username` | Public | Check username availability |

### Content (Proxy → Content Service)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/v1/posts` | Required | Create post |
| GET | `/api/v1/posts` | Optional | Get posts |
| GET | `/api/v1/posts/:postId` | Optional | Get post by ID |
| PATCH | `/api/v1/posts/:postId` | Required | Update post |
| DELETE | `/api/v1/posts/:postId` | Required | Delete post |
| POST | `/api/v1/posts/:postId/comments` | Required | Add comment |
| GET | `/api/v1/posts/:postId/comments` | Optional | Get comments |

---

## 🔐 Authentication

### JWT Middleware

The gateway validates JWT tokens for protected routes:

```typescript
// Middleware extracts and validates JWT
Authorization: Bearer <jwt_token>

// Adds to request context
req.user = {
  accountId: "uuid",
  pageId: "uuid",
  phoneNumber: "+1234567890"
}
```

### Auth Forwarding

For proxied requests, the gateway forwards the Authorization header:

```
Client Request                    Gateway                      Backend Service
     │                               │                               │
     │  Authorization: Bearer xxx    │                               │
     ├──────────────────────────────▶│                               │
     │                               │  Authorization: Bearer xxx    │
     │                               ├──────────────────────────────▶│
```

For gRPC services, the gateway extracts user info and passes it in the gRPC message:

```
Client Request                    Gateway                      gRPC Service
     │                               │                               │
     │  Authorization: Bearer xxx    │                               │
     ├──────────────────────────────▶│                               │
     │                               │  validate JWT                 │
     │                               │  extract accountId            │
     │                               │                               │
     │                               │  SpendRequest {               │
     │                               │    account_id: "uuid"         │
     │                               │    ...                        │
     │                               │  }                            │
     │                               ├──────────────────────────────▶│
```

---

## 🚦 Rate Limiting

### Configuration

```javascript
// middleware/rateLimit.middleware.ts
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 minutes
  max: 100,                   // 100 requests per window
  message: {
    error: "Too many requests",
    message: "Please try again later"
  }
});
```

### Limits by Endpoint

| Endpoint | Limit | Window |
|----------|-------|--------|
| `/api/v1/auth/send-otp` | 5 | 15 min |
| `/api/v1/tokens/spend` | 50 | 15 min |
| General | 100 | 15 min |

---

## 📋 Request Examples

### Token Operations

```bash
# Get balance
curl http://localhost:8080/api/v1/tokens/balance \
  -H "Authorization: Bearer $TOKEN"

# Spend tokens
curl -X POST http://localhost:8080/api/v1/tokens/spend \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "target_type": "post",
    "target_id": "post-uuid",
    "amount": 5
  }'

# Get transactions
curl "http://localhost:8080/api/v1/tokens/transactions?limit=20" \
  -H "Authorization: Bearer $TOKEN"
```

### Feed Operations

```bash
# Global feed
curl "http://localhost:8080/api/v1/feed/global?limit=20&queue_levels=0,1"

# Personalized feed (requires auth)
curl "http://localhost:8080/api/v1/feed/personalized?limit=20" \
  -H "Authorization: Bearer $TOKEN"

# Trending posts
curl "http://localhost:8080/api/v1/feed/trending?time_window=day&limit=10"
```

### Proxied Operations

```bash
# Create post (proxied to content-service)
curl -X POST http://localhost:8080/api/v1/posts \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"content": "Hello Kudos!"}'

# Get profile (proxied to user-service)
curl http://localhost:8080/api/v1/pages/johndoe
```

---

## 🏥 Health Checks

### Full Health Check

```bash
curl http://localhost:8080/health
```

**Response:**
```json
{
  "status": "healthy",
  "service": "api-gateway",
  "timestamp": "2025-01-01T00:00:00.000Z",
  "uptime": 3600.123,
  "services": {
    "token_service": "up",
    "feed_service": "up"
  }
}
```

**Degraded Response (503):**
```json
{
  "status": "degraded",
  "service": "api-gateway",
  "timestamp": "2025-01-01T00:00:00.000Z",
  "services": {
    "token_service": "down",
    "feed_service": "up"
  }
}
```

### Kubernetes Probes

```bash
# Liveness
curl http://localhost:8080/healthz
# Response: "OK"

# Readiness
curl http://localhost:8080/ready
# Response: "Ready" or "Not ready"
```

---

## ⚠️ Error Handling

### Standard Error Format

```json
{
  "error": "Error type",
  "message": "Human-readable description",
  "requestId": "unique-request-id"
}
```

### Error Types

| Status | Error | Cause |
|--------|-------|-------|
| 400 | `Bad Request` | Invalid input data |
| 401 | `Unauthorized` | Missing or invalid token |
| 403 | `Forbidden` | Insufficient permissions |
| 404 | `Not Found` | Route not found |
| 429 | `Too Many Requests` | Rate limit exceeded |
| 500 | `Internal Server Error` | Unexpected error |
| 503 | `Service Unavailable` | Backend service down |

### gRPC Error Mapping

| gRPC Code | HTTP Status |
|-----------|-------------|
| `NOT_FOUND` | 404 |
| `INVALID_ARGUMENT` | 400 |
| `UNAUTHENTICATED` | 401 |
| `PERMISSION_DENIED` | 403 |
| `RESOURCE_EXHAUSTED` | 429 |
| `INTERNAL` | 500 |
| `UNAVAILABLE` | 503 |

---

## 📊 Logging

### Request Logging

Every request is logged with:
- Request ID
- Method and path
- Response status
- Duration
- User ID (if authenticated)

**Log Format:**
```
[2025-01-01T00:00:00.000Z] [req-123abc] POST /api/v1/tokens/spend 200 45ms user=abc123
```

### Error Logging

Errors include full stack trace in development:
```
[ERROR] [req-123abc] Token spend failed: INSUFFICIENT_BALANCE
Stack: Error: INSUFFICIENT_BALANCE
    at TokenClient.spend (...)
```

---

## 🧪 Testing

### Postman Collection

Import `postman-collection.json` for ready-to-use API requests.

### Manual Testing

```bash
# 1. Start all services
docker-compose up -d

# 2. Health check
curl http://localhost:8080/health | jq

# 3. Get auth token
curl -X POST http://localhost:8080/api/v1/auth/send-otp \
  -H "Content-Type: application/json" \
  -d '{"phone": "+1234567890"}'

# 4. Test protected route
export TOKEN="your-jwt-token"
curl http://localhost:8080/api/v1/tokens/balance \
  -H "Authorization: Bearer $TOKEN"
```

---

## 🚀 Deployment

### Docker

```bash
docker build -t kudos-api-gateway .
docker run -d \
  --name api-gateway \
  -p 8080:8080 \
  -e NODE_ENV=production \
  -e JWT_SECRET="..." \
  -e TOKEN_SERVICE_HOST=token-service:50051 \
  -e FEED_SERVICE_HOST=feed-service:50052 \
  -e AUTH_SERVICE_URL=http://auth-service:4000 \
  -e USER_SERVICE_URL=http://user-service:4002 \
  -e CONTENT_SERVICE_URL=http://content-service:4001 \
  kudos-api-gateway
```

### Production Checklist

- [ ] Set `NODE_ENV=production`
- [ ] Configure production service URLs
- [ ] Set strong rate limits
- [ ] Enable CORS for production origin only
- [ ] Set up log aggregation
- [ ] Configure health monitoring
- [ ] Set appropriate timeouts

---

## 🐛 Troubleshooting

### "ECONNREFUSED" Errors

Backend service is not reachable:
```bash
# Check service is running
curl http://localhost:4000/health  # auth
curl http://localhost:4001/health  # content
curl http://localhost:4002/health  # user

# For gRPC services, check logs
docker logs token-service
docker logs feed-service
```

### "gRPC connection failed"

```bash
# Verify gRPC service is running
grpcurl -plaintext localhost:50051 list

# Check environment variables
echo $TOKEN_SERVICE_HOST
echo $FEED_SERVICE_HOST
```

### Rate Limit Issues

```bash
# Check current limits
curl -I http://localhost:8080/api/v1/tokens/balance \
  -H "Authorization: Bearer $TOKEN"

# Headers show limit info:
# X-RateLimit-Limit: 100
# X-RateLimit-Remaining: 99
# X-RateLimit-Reset: 1704067200
```
