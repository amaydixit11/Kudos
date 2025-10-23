# Content Service

Handles all post and comment operations for Kudos platform.

## Features

- ✅ Create, read, update, delete posts
- ✅ Create, read, delete comments
- ✅ Threaded comments (up to 3 levels deep)
- ✅ Free comment tracking (first 2 daily comments)
- ✅ Duplicate post detection
- ✅ Soft deletes (content with tokens can't be deleted)
- ✅ View counting
- ✅ Pagination support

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

Make sure `JWT_SECRET` matches your auth-service!

### 3. Generate Prisma Client

```bash
npm run prisma:generate
```

### 4. Run Development Server

```bash
npm run dev
```

Server runs on `http://localhost:4001`

## API Endpoints

### Posts

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/v1/posts` | Required | Create a new post |
| GET | `/api/v1/posts` | Optional | Get all posts (feed) |
| GET | `/api/v1/posts/:postId` | Optional | Get post by ID |
| GET | `/api/v1/users/:username/posts` | Optional | Get user's posts |
| PATCH | `/api/v1/posts/:postId` | Required | Update post |
| DELETE | `/api/v1/posts/:postId` | Required | Delete post |

### Comments

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/v1/posts/:postId/comments` | Required | Add comment to post |
| GET | `/api/v1/posts/:postId/comments` | Public | Get post's comments |
| GET | `/api/v1/comments/:commentId` | Public | Get comment by ID |
| DELETE | `/api/v1/comments/:commentId` | Required | Delete comment |

## Request Examples

### Create Post

```bash
curl -X POST http://localhost:4001/api/v1/posts \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{"content": "Hello Kudos!"}'
```

### Get Posts (Feed)

```bash
curl "http://localhost:4001/api/v1/posts?limit=20&offset=0&sort_by=created_at"
```

### Create Comment

```bash
curl -X POST http://localhost:4001/api/v1/posts/POST_ID/comments \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{"content": "Great post!"}'
```

### Reply to Comment

```bash
curl -X POST http://localhost:4001/api/v1/posts/POST_ID/comments \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "content": "I agree!",
    "parent_comment_id": "PARENT_COMMENT_ID"
  }'
```

## Response Formats

### Post Response

```json
{
  "post_id": "uuid",
  "content": "Post content",
  "total_tokens_received": 0,
  "unique_spenders_count": 0,
  "comments_count": 0,
  "views_count": 0,
  "queue_level": 0,
  "visibility_score": 0,
  "is_edited": false,
  "edited_at": null,
  "created_at": "2025-01-01T00:00:00.000Z",
  "updated_at": "2025-01-01T00:00:00.000Z",
  "author": {
    "page_id": "uuid",
    "username": "johndoe",
    "display_name": "John Doe",
    "avatar_url": "https://..."
  }
}
```

### Comment Response

```json
{
  "comment_id": "uuid",
  "content": "Comment content",
  "total_tokens_received": 0,
  "unique_spenders_count": 0,
  "thread_depth": 0,
  "parent_comment_id": null,
  "was_free": true,
  "token_cost": 0,
  "created_at": "2025-01-01T00:00:00.000Z",
  "author": {
    "page_id": "uuid",
    "username": "johndoe",
    "display_name": "John Doe",
    "avatar_url": "https://..."
  }
}
```

## Business Rules

### Posts

- Content: 1-2000 characters
- Can edit only if no tokens received
- Can delete only if no tokens received
- Duplicate detection: same content within 5 minutes blocked
- All posts start in Queue 0 (hot feed)

### Comments

- Content: 1-1000 characters
- First 2 comments per day are free
- Additional comments cost 1 token (enforced by token-service)
- Maximum thread depth: 3 levels
- Can delete only if no tokens received

## Testing

Use the auth-service to get a JWT token first:

```bash
# 1. Send OTP
curl -X POST http://localhost:4000/api/v1/auth/send-otp \
  -H "Content-Type: application/json" \
  -d '{"phone": "+1234567890"}'

# 2. Verify OTP
curl -X POST http://localhost:4000/api/v1/auth/verify-otp \
  -H "Content-Type: application/json" \
  -d '{
    "verification_id": "...",
    "code": "123456"
  }'

# 3. Use the returned access token for content-service requests
```

## Error Handling

All errors follow this format:

```json
{
  "error": "Error type",
  "message": "Human-readable message",
  "details": {} // Optional
}
```

Common errors:
- `400` - Validation error, invalid input
- `401` - Authentication required or token expired
- `403` - Forbidden (e.g., editing someone else's post)
- `404` - Resource not found
- `409` - Conflict (e.g., duplicate content)
- `500` - Server error

## Next Steps

After content-service is working:

1. **User Service** - Profile management, page creation
2. **API Gateway** - Central routing + rate limiting
3. **Token Service** (Go) - Financial transactions
4. **Feed Service** (Go) - MLFQ + advanced feed logic

## Notes

- Token spending is not enforced yet (that's token-service's job)
- Feed uses simple sorting for now (feed-service will add MLFQ)
- All timestamps are in ISO 8601 format (UTC)