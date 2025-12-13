# Auth Service

Authentication and authorization service for the Kudos platform using phone number verification.

## 🚀 Features

- ✅ **Phone Number Verification** — OTP via Twilio SMS
- ✅ **JWT Authentication** — Access and refresh tokens
- ✅ **Account Management** — One account per phone number
- ✅ **Secure Sessions** — Token refresh mechanism
- ✅ **New User Onboarding** — Auto-creates account with 100 tokens

## 📁 Project Structure

```
auth-service/
├── src/
│   ├── api/
│   │   ├── controllers/        # Request handlers
│   │   ├── routes/            # Route definitions
│   │   ├── services/          # Business logic
│   │   └── validators/        # Input validation
│   ├── middleware/            # Auth middleware
│   ├── utils/                 # Helpers (JWT, OTP)
│   ├── app.ts                 # Express app setup
│   └── server.ts              # Server entry point
├── prisma/
│   └── schema.prisma          # Database schema
├── Dockerfile                 # Container build
├── package.json
└── .env.example
```

## 🛠️ Setup

### Prerequisites

- Node.js 18+
- PostgreSQL 15+
- Twilio account (for SMS OTP)

### Installation

```bash
# 1. Install dependencies
npm install

# 2. Copy environment file
cp .env.example .env

# 3. Edit .env with your settings
# - DATABASE_URL
# - JWT_SECRET
# - TWILIO_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE

# 4. Generate Prisma client
npm run prisma:generate

# 5. Run development server
npm run dev
```

Server runs on `http://localhost:4000`

### Environment Variables

```bash
# Database
DATABASE_URL="postgresql://user:pass@localhost:5432/kudos?schema=public"

# JWT
JWT_SECRET="your-secret-key"
JWT_EXPIRES_IN="7d"
JWT_REFRESH_EXPIRES_IN="30d"

# Twilio (for SMS)
TWILIO_SID="your-twilio-sid"
TWILIO_AUTH_TOKEN="your-twilio-auth-token"
TWILIO_PHONE="+1234567890"

# Server
PORT=4000
NODE_ENV=development
```

---

## 📡 API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/v1/auth/send-otp` | Public | Send OTP to phone |
| POST | `/api/v1/auth/verify-otp` | Public | Verify OTP & login |
| POST | `/api/v1/auth/refresh` | Public | Refresh access token |
| POST | `/api/v1/auth/logout` | Required | Invalidate session |
| GET | `/api/v1/auth/me` | Required | Get current user |
| GET | `/health` | Public | Health check |

---

## 🔐 Authentication Flow

```
┌─────────────┐                                       ┌─────────────┐
│   Client    │                                       │ Auth Service│
└──────┬──────┘                                       └──────┬──────┘
       │                                                      │
       │  POST /auth/send-otp                                 │
       │  { phone: "+1234567890" }                            │
       ├─────────────────────────────────────────────────────▶│
       │                                                      │
       │                                              Generate OTP
       │                                              Store in DB
       │                                              Send via Twilio
       │                                                      │
       │  { verification_id: "uuid", expires_at: "..." }      │
       │◀─────────────────────────────────────────────────────┤
       │                                                      │
       │  POST /auth/verify-otp                               │
       │  { verification_id: "uuid", code: "123456" }         │
       ├─────────────────────────────────────────────────────▶│
       │                                                      │
       │                                              Validate code
       │                                              Create/find account
       │                                              Generate JWT
       │                                                      │
       │  {                                                   │
       │    account: { account_id, phone, token_balance },    │
       │    tokens: {                                         │
       │      access_token: "jwt...",                         │
       │      refresh_token: "jwt..."                         │
       │    }                                                 │
       │  }                                                   │
       │◀─────────────────────────────────────────────────────┤
       │                                                      │
       │  All subsequent requests:                            │
       │  Authorization: Bearer <access_token>                │
       ├─────────────────────────────────────────────────────▶│
```

---

## 📋 Request Examples

### 1. Send OTP

```bash
curl -X POST http://localhost:4000/api/v1/auth/send-otp \
  -H "Content-Type: application/json" \
  -d '{"phone": "+1234567890"}'
```

**Success Response (200):**
```json
{
  "verification_id": "123e4567-e89b-12d3-a456-426614174000",
  "expires_at": "2025-01-01T12:05:00.000Z",
  "message": "OTP sent successfully"
}
```

**Phone Validation Rules:**
- Must start with `+`
- Must be E.164 format (e.g., `+1234567890`)
- 7-15 digits after country code

### 2. Verify OTP

```bash
curl -X POST http://localhost:4000/api/v1/auth/verify-otp \
  -H "Content-Type: application/json" \
  -d '{
    "verification_id": "123e4567-e89b-12d3-a456-426614174000",
    "code": "123456"
  }'
```

**Success Response (200) — Existing User:**
```json
{
  "account": {
    "account_id": "uuid",
    "phone_number": "+1234567890",
    "token_balance": 100.00,
    "is_new_user": false
  },
  "page": {
    "page_id": "uuid",
    "username": "johndoe",
    "display_name": "John Doe"
  },
  "tokens": {
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

**Success Response (200) — New User:**
```json
{
  "account": {
    "account_id": "uuid",
    "phone_number": "+1234567890",
    "token_balance": 100.00,
    "is_new_user": true
  },
  "page": null,
  "tokens": {
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

> **Note:** New users have `page: null` and must create a profile before posting.

### 3. Refresh Token

```bash
curl -X POST http://localhost:4000/api/v1/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{"refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."}'
```

**Success Response (200):**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### 4. Get Current User

```bash
curl http://localhost:4000/api/v1/auth/me \
  -H "Authorization: Bearer <access_token>"
```

**Success Response (200):**
```json
{
  "account_id": "uuid",
  "phone_number": "+1234567890",
  "token_balance": 100.00,
  "page": {
    "page_id": "uuid",
    "username": "johndoe",
    "display_name": "John Doe",
    "avatar_url": "https://..."
  }
}
```

---

## 🔒 JWT Token Structure

### Access Token Payload

```json
{
  "accountId": "uuid",
  "phoneNumber": "+1234567890",
  "pageId": "uuid",  // null if no profile created
  "type": "access",
  "iat": 1704067200,
  "exp": 1704672000
}
```

### Refresh Token Payload

```json
{
  "accountId": "uuid",
  "type": "refresh",
  "iat": 1704067200,
  "exp": 1706659200
}
```

### Token Lifetimes

| Token Type | Default Lifetime |
|------------|------------------|
| Access Token | 7 days |
| Refresh Token | 30 days |
| OTP Code | 5 minutes |

---

## ⚠️ Error Handling

All errors follow this format:

```json
{
  "error": "Error type",
  "message": "Human-readable message",
  "details": {}
}
```

### Common Errors

| Status | Error | Cause |
|--------|-------|-------|
| 400 | `Validation error` | Invalid phone format, missing fields |
| 401 | `Invalid or expired OTP` | Wrong code or expired |
| 401 | `Token expired` | JWT needs refresh |
| 404 | `Verification not found` | Invalid verification_id |
| 429 | `Too many attempts` | Rate limit exceeded |

### OTP Validation Rules

- **Max attempts:** 3 per verification
- **Expiry:** 5 minutes
- **Cooldown:** 60 seconds between send requests
- **Format:** 6 numeric digits

---

## 🧪 Testing

### Manual Testing Flow

```bash
# 1. Health check
curl http://localhost:4000/health

# 2. Send OTP (check logs for code in dev mode)
curl -X POST http://localhost:4000/api/v1/auth/send-otp \
  -H "Content-Type: application/json" \
  -d '{"phone": "+1234567890"}'

# 3. Verify OTP (use code from logs or SMS)
curl -X POST http://localhost:4000/api/v1/auth/verify-otp \
  -H "Content-Type: application/json" \
  -d '{
    "verification_id": "from-step-2",
    "code": "123456"
  }'

# 4. Access protected route
export TOKEN="access_token_from_step_3"
curl http://localhost:4000/api/v1/auth/me \
  -H "Authorization: Bearer $TOKEN"
```

### Development Mode

In development mode (`NODE_ENV=development`):
- OTP codes are logged to console
- SMS sending can be skipped
- Shorter token lifetimes for testing

---

## 🔗 Integration with Other Services

### Services That Use Auth Tokens

| Service | How It Uses Auth |
|---------|------------------|
| **API Gateway** | Validates JWT, extracts accountId/pageId |
| **Content Service** | Gets author info from token |
| **User Service** | Associates profiles with accounts |
| **Token Service** | Identifies spending account |

### JWT Secret Sharing

All services must use the same `JWT_SECRET`:
```bash
# All .env files must have identical value
JWT_SECRET="your-shared-secret-key"
```

---

## 🐛 Troubleshooting

### "OTP not received"

1. Check Twilio credentials in `.env`
2. Verify phone number format (`+country_code...`)
3. Check Twilio console for delivery status
4. In dev mode, check console logs for OTP

### "Token expired" errors

1. Check system clocks are synchronized
2. Verify `JWT_EXPIRES_IN` setting
3. Use refresh token to get new access token
4. Check if token was invalidated by logout

### "Phone already registered"

This is expected behavior—phone numbers are unique. The user should:
1. Use the existing account
2. Or contact support for recovery

### Database connection errors

```bash
# Check PostgreSQL is running
pg_isready -h localhost -p 5432

# Verify connection string
psql $DATABASE_URL

# Regenerate Prisma client
npm run prisma:generate
```

---

## 🚀 Deployment

### Docker

```bash
# Build image
docker build -t kudos-auth-service .

# Run container
docker run -d \
  --name auth-service \
  -p 4000:4000 \
  -e DATABASE_URL="postgresql://..." \
  -e JWT_SECRET="..." \
  -e TWILIO_SID="..." \
  -e TWILIO_AUTH_TOKEN="..." \
  -e TWILIO_PHONE="+..." \
  kudos-auth-service
```

### Production Checklist

- [ ] Set strong `JWT_SECRET`
- [ ] Configure production Twilio credentials
- [ ] Enable HTTPS
- [ ] Set `NODE_ENV=production`
- [ ] Configure rate limiting
- [ ] Set up log aggregation
- [ ] Enable health monitoring

---

## 📊 Monitoring

### Health Check

```bash
curl http://localhost:4000/health
```

Response:
```json
{
  "status": "healthy",
  "service": "auth-service",
  "timestamp": "2025-01-01T00:00:00.000Z"
}
```

### Key Metrics to Track

- OTP send success/failure rate
- OTP verification success/failure rate
- New account creation rate
- Token refresh rate
- Authentication errors by type
