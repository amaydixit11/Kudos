# User Service

User profile and page management service for the Kudos platform.

## Features

- ✅ Create user profiles (pages)
- ✅ Update profile information
- ✅ Avatar upload/delete (S3/R2)
- ✅ Username validation and availability check
- ✅ User search
- ✅ Profile viewing (public/private data separation)

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Variables

Copy `.env.example` to `.env` and configure:

```bash
cp .env.example .env
```

**Required variables:**
- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - Must match auth-service secret

**Optional (for avatar uploads):**
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `S3_BUCKET_NAME`

### 3. Generate Prisma Client

```bash
npm run prisma:generate
```

### 4. Run Development Server

```bash
npm run dev
```

Server runs on `http://localhost:4002`

---

## API Endpoints

### Profile Management

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/v1/pages` | Required | Create profile |
| GET | `/api/v1/pages/me` | Required | Get own profile |
| PATCH | `/api/v1/pages/me` | Required | Update profile |
| POST | `/api/v1/pages/me/avatar` | Required | Upload avatar |
| DELETE | `/api/v1/pages/me/avatar` | Required | Delete avatar |
| GET | `/api/v1/pages/:username` | Optional | Get profile by username |
| GET | `/api/v1/pages/check-username` | Public | Check username availability |
| GET | `/api/v1/pages/search` | Public | Search users |

---

## Request Examples

### 1. Create Profile

```bash
curl -X POST http://localhost:4002/api/v1/pages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "username": "johndoe",
    "display_name": "John Doe",
    "bio": "Software developer and token enthusiast"
  }'
```

**Response:**
```json
{
  "page_id": "uuid",
  "username": "johndoe",
  "display_name": "John Doe",
  "bio": "Software developer and token enthusiast",
  "avatar_url": null,
  "followers_count": 0,
  "posts_count": 0,
  "total_tokens_earned": 0,
  "created_at": "2025-01-01T00:00:00.000Z"
}
```

### 2. Get Own Profile

```bash
curl http://localhost:4002/api/v1/pages/me \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

**Response:**
```json
{
  "page_id": "uuid",
  "username": "johndoe",
  "display_name": "John Doe",
  "bio": "Software developer and token enthusiast",
  "avatar_url": "https://cdn.example.com/avatars/...",
  "followers_count": 42,
  "posts_count": 15,
  "total_tokens_earned": 1250.50,
  "token_balance": 543,
  "tokens_earned_lifetime": 2340.75,
  "tokens_spent_lifetime": 1797.25,
  "posts_created_count": 15,
  "comments_created_count": 87,
  "member_since": "2025-01-01T00:00:00.000Z",
  "created_at": "2025-01-01T00:00:00.000Z",
  "is_own_profile": true
}
```

### 3. Update Profile

```bash
curl -X PATCH http://localhost:4002/api/v1/pages/me \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "display_name": "John D.",
    "bio": "Updated bio text"
  }'
```

### 4. Upload Avatar

```bash
curl -X POST http://localhost:4002/api/v1/pages/me/avatar \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "avatar=@/path/to/image.jpg"
```

**Response:**
```json
{
  "page_id": "uuid",
  "username": "johndoe",
  "avatar_url": "https://cdn.example.com/avatars/abc123.webp",
  ...
}
```

### 5. Check Username Availability

```bash
curl "http://localhost:4002/api/v1/pages/check-username?username=johndoe"
```

**Response (Available):**
```json
{
  "available": true,
  "message": "Username is available"
}
```

**Response (Taken):**
```json
{
  "available": false,
  "reason": "taken",
  "message": "This username is already taken"
}
```

**Response (Reserved):**
```json
{
  "available": false,
  "reason": "reserved",
  "message": "This username is reserved"
}
```

### 6. Get Profile by Username

```bash
curl http://localhost:4002/api/v1/pages/johndoe
```

### 7. Search Users

```bash
curl "http://localhost:4002/api/v1/pages/search?query=john&limit=10&offset=0"
```

**Response:**
```json
{
  "users": [
    {
      "page_id": "uuid",
      "username": "johndoe",
      "display_name": "John Doe",
      "avatar_url": "https://...",
      "followers_count": 42,
      "posts_count": 15,
      "total_tokens_earned": 1250.50
    }
  ],
  "pagination": {
    "total": 1,
    "limit": 10,
    "offset": 0,
    "has_more": false
  }
}
```

---

## Business Rules

### Username Rules
- **Format**: 3-30 characters, lowercase letters, numbers, underscores only
- **Reserved**: System usernames (admin, moderator, etc.) cannot be used
- **Unique**: Each username can only be used once
- **Immutable**: Usernames cannot be changed after creation (MVP)

### Display Name Rules
- **Length**: 1-100 characters
- **Required**: Cannot be empty
- **Sanitization**: Multiple spaces collapsed to single space

### Bio Rules
- **Length**: Max 500 characters
- **Optional**: Can be null or empty
- **Prohibited Content**: Cannot contain URLs, emails, or phone numbers
- **Sanitization**: Trimmed and whitespace normalized

### Avatar Rules
- **File Types**: JPEG, PNG, WebP, GIF
- **Max Size**: 5MB (configurable)
- **Processing**: Auto-resized to 400x400px and converted to WebP
- **Storage**: Uploaded to S3/Cloudflare R2
- **CDN**: Served via public URL

### Profile Creation
- **One per account**: Each account can only have one profile (MVP)
- **Required after registration**: Users must create profile before posting
- **Immutable username**: Username cannot be changed once set

---

## Error Handling

All errors follow this format:

```json
{
  "error": "Error type",
  "message": "Human-readable message",
  "details": {}
}
```

### Common Errors

**400 - Validation Error**
```json
{
  "error": "Validation error",
  "message": "Invalid request data",
  "details": [
    {
      "field": "username",
      "message": "Username can only contain lowercase letters, numbers, and underscores"
    }
  ]
}
```

**401 - Unauthorized**
```json
{
  "error": "Authentication required",
  "message": "No authorization header provided"
}
```

**404 - Not Found**
```json
{
  "error": "Not found",
  "message": "User not found"
}
```

**409 - Conflict**
```json
{
  "error": "Conflict",
  "message": "Username is already taken"
}
```

---

## Testing

### Manual Testing Flow

1. **Get JWT Token** (from auth-service)
```bash
# Send OTP
curl -X POST http://localhost:4000/api/v1/auth/send-otp \
  -H "Content-Type: application/json" \
  -d '{"phone": "+1234567890"}'

# Verify OTP
curl -X POST http://localhost:4000/api/v1/auth/verify-otp \
  -H "Content-Type: application/json" \
  -d '{
    "verification_id": "...",
    "code": "123456"
  }'
```

2. **Create Profile**
```bash
export TOKEN="your_jwt_token_here"

curl -X POST http://localhost:4002/api/v1/pages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "username": "testuser",
    "display_name": "Test User",
    "bio": "This is a test account"
  }'
```

3. **View Profile**
```bash
curl http://localhost:4002/api/v1/pages/me \
  -H "Authorization: Bearer $TOKEN"
```

4. **Update Profile**
```bash
curl -X PATCH http://localhost:4002/api/v1/pages/me \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"display_name": "Updated Name"}'
```

### Check Username Script

```bash
npm run check-username johndoe
```

Output:
```
🔍 Checking username: "johndoe"

📝 Normalized: "johndoe"
✓ Format valid: ✅
✓ Reserved: ✅ No
✓ Available: ❌ Taken
   → Registered by: John Doe
   → Since: 1/1/2025
```

---

## Integration with Other Services

### Auth Service
- **Dependency**: Requires JWT tokens generated by auth-service
- **JWT Secret**: Must match auth-service configuration
- **Account Validation**: Verifies account exists before creating profile

### Content Service
- **Profile Required**: Users must have profile before creating posts
- **Author Information**: Profile data used for post/comment attribution
- **Stats Sync**: Post/comment counts maintained by content-service

### Token Service (Future)
- **Token Balance**: Profile includes wallet information
- **Earnings**: Total tokens earned displayed on profile
- **Rankings**: Top earners featured in search results

---

## S3/Cloudflare R2 Setup

### AWS S3

1. Create S3 bucket:
```bash
aws s3 mb s3://kudos-avatars --region us-east-1
```

2. Enable public access:
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PublicReadGetObject",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::kudos-avatars/*"
    }
  ]
}
```

3. Configure CORS:
```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET", "PUT", "POST"],
    "AllowedOrigins": ["*"],
    "ExposeHeaders": []
  }
]
```

### Cloudflare R2

1. Create R2 bucket in Cloudflare dashboard

2. Get credentials:
   - Account ID
   - Access Key ID
   - Secret Access Key

3. Configure `.env`:
```bash
AWS_REGION=auto
AWS_ACCESS_KEY_ID=your_r2_access_key
AWS_SECRET_ACCESS_KEY=your_r2_secret_key
S3_BUCKET_NAME=kudos-avatars
S3_ENDPOINT=https://your-account-id.r2.cloudflarestorage.com
CDN_URL=https://avatars.yourdomain.com  # Optional custom domain
```

4. Set up custom domain (recommended):
   - Add CNAME: `avatars.yourdomain.com` → `your-account-id.r2.dev`
   - Enable in R2 bucket settings

---

## Performance Considerations

### Database Indexes
- `username` - Unique index for fast lookups
- `accountId` - Index for user-to-profile mapping
- Search uses `contains` - consider adding pg_trgm for fuzzy search

### Caching Strategy (Future)
```typescript
// Example: Cache profile data in Redis
const cacheKey = `profile:${username}`;
const cached = await redis.get(cacheKey);

if (cached) {
  return JSON.parse(cached);
}

const profile = await prisma.page.findUnique(...);
await redis.setex(cacheKey, 3600, JSON.stringify(profile)); // 1 hour
```

### Avatar Optimization
- Images auto-converted to WebP (85% quality)
- Resized to 400x400px
- Cached with 1-year max-age
- Served via CDN

---

## Monitoring

### Health Check
```bash
curl http://localhost:4002/health
```

### Logs
Development logs include:
- Request details (method, path, body)
- Database queries (via Prisma)
- Error stack traces

Production logs:
- Errors only
- Structured JSON format

### Metrics to Track
- Profile creation rate
- Avatar upload success/failure rate
- Username availability checks
- Search query performance
- API response times

---

## Next Steps

After user-service is complete:

1. **API Gateway** - Route all requests through central gateway
2. **Token Service (Go)** - Integrate wallet data with profiles
3. **Analytics** - Track profile views, follower growth
4. **Follow System** - Add follow/unfollow functionality
5. **Verification Badges** - Add verified user badges

---

## Troubleshooting

### "Profile not found" after registration
- User must create profile before accessing other features
- Check if account has completed phone verification
- Verify JWT token contains correct `accountId`

### Avatar upload fails
- Check AWS credentials in `.env`
- Verify S3 bucket exists and is accessible
- Check file size (max 5MB)
- Ensure file type is supported (JPEG, PNG, WebP, GIF)

### Username already taken
- Check with `npm run check-username <username>`
- Usernames are case-insensitive (`JohnDoe` = `johndoe`)
- Reserved usernames cannot be used

### Database connection errors
- Verify `DATABASE_URL` in `.env`
- Check PostgreSQL is running
- Run `npm run prisma:generate`