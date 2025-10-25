# User Service Testing Guide

## Prerequisites

1. **Auth Service Running** (port 4000)
2. **PostgreSQL Running** (port 5432)
3. **User Service Running** (port 4002)

---

## Test Flow

### Step 1: Register & Get Token

```bash
# 1. Send OTP to phone
curl -X POST http://localhost:4000/api/v1/auth/send-otp \
  -H "Content-Type: application/json" \
  -d '{"phone": "+1234567890"}'

# Response:
# {
#   "verification_id": "uuid",
#   "expires_at": "2025-01-01T00:05:00.000Z"
# }

# 2. Verify OTP (check your phone or database for code)
curl -X POST http://localhost:4000/api/v1/auth/verify-otp \
  -H "Content-Type: application/json" \
  -d '{
    "verification_id": "YOUR_VERIFICATION_ID",
    "code": "123456"
  }'

# Response:
# {
#   "account": { ... },
#   "tokens": {
#     "access": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
#     "refresh": "..."
#   }
# }

# Save the access token
export TOKEN="YOUR_ACCESS_TOKEN"
```

---

### Step 2: Test Profile Creation

```bash
# Create profile
curl -X POST http://localhost:4002/api/v1/pages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "username": "testuser123",
    "display_name": "Test User",
    "bio": "This is my test profile"
  }'

# Expected: 201 Created
# {
#   "page_id": "uuid",
#   "username": "testuser123",
#   "display_name": "Test User",
#   "bio": "This is my test profile",
#   "avatar_url": null,
#   "followers_count": 0,
#   "posts_count": 0,
#   "total_tokens_earned": 0,
#   "created_at": "2025-01-01T00:00:00.000Z"
# }
```

**Test Cases**:

```bash
# ❌ Duplicate profile (should fail with 409)
curl -X POST http://localhost:4002/api/v1/pages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"username": "testuser456", "display_name": "Another User"}'

# ❌ Invalid username format (should fail with 400)
curl -X POST http://localhost:4002/api/v1/pages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"username": "Test User!", "display_name": "Test"}'

# ❌ Reserved username (should fail with 400)
curl -X POST http://localhost:4002/api/v1/pages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"username": "admin", "display_name": "Admin User"}'

# ❌ Bio with URL (should fail with 400)
curl -X POST http://localhost:4002/api/v1/pages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "username": "testuser789",
    "display_name": "Test",
    "bio": "Check out my website: https://example.com"
  }'
```

---

### Step 3: Test Username Availability

```bash
# ✅ Check available username
curl "http://localhost:4002/api/v1/pages/check-username?username=availableuser"

# Expected:
# {
#   "available": true,
#   "message": "Username is available"
# }

# ❌ Check taken username
curl "http://localhost:4002/api/v1/pages/check-username?username=testuser123"

# Expected:
# {
#   "available": false,
#   "reason": "taken",
#   "message": "This username is already taken"
# }

# ❌ Check reserved username
curl "http://localhost:4002/api/v1/pages/check-username?username=admin"

# Expected:
# {
#   "available": false,
#   "reason": "reserved",
#   "message": "This username is reserved"
# }
```

---

### Step 4: Test Profile Retrieval

```bash
# Get own profile
curl http://localhost:4002/api/v1/pages/me \
  -H "Authorization: Bearer $TOKEN"

# Expected: 200 OK with full profile data including private info

# Get profile by username (public view)
curl http://localhost:4002/api/v1/pages/testuser123

# Expected: 200 OK with public profile data only

# ❌ Get non-existent profile
curl http://localhost:4002/api/v1/pages/nonexistentuser

# Expected: 404 Not Found
```

---

### Step 5: Test Profile Update

```bash
# Update display name
curl -X PATCH http://localhost:4002/api/v1/pages/me \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"display_name": "Updated Name"}'

# Expected: 200 OK with updated profile

# Update bio
curl -X PATCH http://localhost:4002/api/v1/pages/me \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"bio": "New bio text"}'

# Clear bio
curl -X PATCH http://localhost:4002/api/v1/pages/me \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"bio": null}'

# Update both
curl -X PATCH http://localhost:4002/api/v1/pages/me \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "display_name": "Final Name",
    "bio": "Final bio"
  }'
```

---

### Step 6: Test Avatar Upload

```bash
# Create a test image first
convert -size 500x500 xc:blue test-avatar.jpg  # Using ImageMagick

# Upload avatar
curl -X POST http://localhost:4002/api/v1/pages/me/avatar \
  -H "Authorization: Bearer $TOKEN" \
  -F "avatar=@test-avatar.jpg"

# Expected: 200 OK with updated avatar_url

# ❌ Upload without file
curl -X POST http://localhost:4002/api/v1/pages/me/avatar \
  -H "Authorization: Bearer $TOKEN"

# Expected: 400 Bad Request

# ❌ Upload oversized file (>5MB)
dd if=/dev/zero of=large-file.jpg bs=1M count=6
curl -X POST http://localhost:4002/api/v1/pages/me/avatar \
  -H "Authorization: Bearer $TOKEN" \
  -F "avatar=@large-file.jpg"

# Expected: 400 Bad Request

# ❌ Upload invalid file type
curl -X POST http://localhost:4002/api/v1/pages/me/avatar \
  -H "Authorization: Bearer $TOKEN" \
  -F "avatar=@document.pdf"

# Expected: 400 Bad Request
```

---

### Step 7: Test Avatar Deletion

```bash
# Delete avatar
curl -X DELETE http://localhost:4002/api/v1/pages/me/avatar \
  -H "Authorization: Bearer $TOKEN"

# Expected: 200 OK with avatar_url set to null

# ❌ Delete when no avatar exists
curl -X DELETE http://localhost:4002/api/v1/pages/me/avatar \
  -H "Authorization: Bearer $TOKEN"

# Expected: 400 Bad Request
```

---

### Step 8: Test User Search

```bash
# Search by username
curl "http://localhost:4002/api/v1/pages/search?query=test&limit=10&offset=0"

# Expected: 200 OK with matching users

# Search by display name
curl "http://localhost:4002/api/v1/pages/search?query=user&limit=5"

# Search with pagination
curl "http://localhost:4002/api/v1/pages/search?query=test&limit=2&offset=2"

# ❌ Empty query
curl "http://localhost:4002/api/v1/pages/search?query="

# Expected: 400 Bad Request
```

---

### Step 9: Test Authentication

```bash
# ❌ Create profile without token
curl -X POST http://localhost:4002/api/v1/pages \
  -H "Content-Type: application/json" \
  -d '{"username": "noauth", "display_name": "No Auth"}'

# Expected: 401 Unauthorized

# ❌ Invalid token
curl http://localhost:4002/api/v1/pages/me \
  -H "Authorization: Bearer invalid_token"

# Expected: 401 Unauthorized

# ❌ Expired token (wait for token to expire or use old token)
curl http://localhost:4002/api/v1/pages/me \
  -H "Authorization: Bearer EXPIRED_TOKEN"

# Expected: 401 Unauthorized
```

---

## Integration Tests

### Test with Content Service

```bash
# 1. Create profile (user-service)
curl -X POST http://localhost:4002/api/v1/pages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"username": "contenttest", "display_name": "Content Test"}'

# 2. Create post (content-service - should work now)
curl -X POST http://localhost:4001/api/v1/posts \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"content": "My first post after creating profile!"}'

# Expected: 201 Created

# 3. Verify post author has profile data
curl http://localhost:4001/api/v1/posts

# Expected: Post should include author profile information
```

---

## Database Verification

```bash
# Connect to PostgreSQL
psql -U postgres -d kudos

# Check accounts
SELECT id, phone, token_balance, created_at FROM accounts;

# Check pages
SELECT page_id, username, display_name, account_id, created_at FROM pages;

# Verify foreign key relationships
SELECT 
  a.phone,
  p.username,
  p.display_name
FROM accounts a
LEFT JOIN pages p ON a.id = p.account_id;
```

---

## Performance Testing

```bash
# Install Apache Bench
sudo apt-get install apache2-utils

# Test health endpoint
ab -n 1000 -c 10 http://localhost:4002/health

# Test username check (no auth required)
ab -n 100 -c 5 "http://localhost:4002/api/v1/pages/check-username?username=testuser"

# Test profile retrieval
ab -n 100 -c 5 -H "Authorization: Bearer $TOKEN" http://localhost:4002/api/v1/pages/me
```

---

## Error Scenarios

### Scenario 1: Database Down
```bash
# Stop PostgreSQL
docker stop postgres

# Try to create profile
curl -X POST http://localhost:4002/api/v1/pages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"username": "test", "display_name": "Test"}'

# Expected: 500 Internal Server Error

# Restart PostgreSQL
docker start postgres
```

### Scenario 2: S3 Unavailable
```bash
# Set invalid AWS credentials in .env
AWS_ACCESS_KEY_ID=invalid
AWS_SECRET_ACCESS_KEY=invalid

# Restart service
npm run dev

# Try to upload avatar
curl -X POST http://localhost:4002/api/v1/pages/me/avatar \
  -H "Authorization: Bearer $TOKEN" \
  -F "avatar=@test-avatar.jpg"

# Expected: 500 Internal Server Error with upload error message
```

---

## Automated Test Script

Create `test-user-service.sh`:

```bash
#!/bin/bash

set -e

BASE_URL="http://localhost:4002"
AUTH_URL="http://localhost:4000"

echo "🧪 User Service Integration Tests"
echo "=================================="

# Step 1: Get token
echo "1️⃣  Getting authentication token..."
PHONE="+1$(date +%s)"  # Unique phone number

OTP_RESPONSE=$(curl -s -X POST $AUTH_URL/api/v1/auth/send-otp \
  -H "Content-Type: application/json" \
  -d "{\"phone\": \"$PHONE\"}")

VERIFICATION_ID=$(echo $OTP_RESPONSE | jq -r '.verification_id')

# Get OTP from database (for testing)
OTP=$(psql -U postgres -d kudos -t -c "SELECT verification_code FROM phone_verifications WHERE verification_id='$VERIFICATION_ID'" | xargs)

TOKEN_RESPONSE=$(curl -s -X POST $AUTH_URL/api/v1/auth/verify-otp \
  -H "Content-Type: application/json" \
  -d "{\"verification_id\": \"$VERIFICATION_ID\", \"code\": \"$OTP\"}")

TOKEN=$(echo $TOKEN_RESPONSE | jq -r '.tokens.access')
echo "✅ Token obtained"

# Step 2: Test profile creation
echo "2️⃣  Testing profile creation..."
USERNAME="testuser$(date +%s)"

CREATE_RESPONSE=$(curl -s -X POST $BASE_URL/api/v1/pages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{
    \"username\": \"$USERNAME\",
    \"display_name\": \"Test User\",
    \"bio\": \"Automated test profile\"
  }")

PAGE_ID=$(echo $CREATE_RESPONSE | jq -r '.page_id')

if [ "$PAGE_ID" != "null" ]; then
  echo "✅ Profile created: $USERNAME"
else
  echo "❌ Profile creation failed"
  echo $CREATE_RESPONSE | jq
  exit 1
fi

# Step 3: Test duplicate profile (should fail)
echo "3️⃣  Testing duplicate profile prevention..."
DUPLICATE_RESPONSE=$(curl -s -w "\n%{http_code}" -X POST $BASE_URL/api/v1/pages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{\"username\": \"another\", \"display_name\": \"Another\"}")

HTTP_CODE=$(echo "$DUPLICATE_RESPONSE" | tail -n1)
if [ "$HTTP_CODE" = "409" ]; then
  echo "✅ Duplicate profile correctly rejected"
else
  echo "❌ Should have rejected duplicate profile"
  exit 1
fi

# Step 4: Test username availability
echo "4️⃣  Testing username availability check..."
AVAIL_RESPONSE=$(curl -s "$BASE_URL/api/v1/pages/check-username?username=available999")
IS_AVAILABLE=$(echo $AVAIL_RESPONSE | jq -r '.available')

if [ "$IS_AVAILABLE" = "true" ]; then
  echo "✅ Username availability check works"
else
  echo "❌ Username availability check failed"
  exit 1
fi

# Step 5: Test profile retrieval
echo "5️⃣  Testing profile retrieval..."
MY_PROFILE=$(curl -s $BASE_URL/api/v1/pages/me \
  -H "Authorization: Bearer $TOKEN")

RETRIEVED_USERNAME=$(echo $MY_PROFILE | jq -r '.username')

if [ "$RETRIEVED_USERNAME" = "$USERNAME" ]; then
  echo "✅ Profile retrieval works"
else
  echo "❌ Profile retrieval failed"
  exit 1
fi

# Step 6: Test profile update
echo "6️⃣  Testing profile update..."
UPDATE_RESPONSE=$(curl -s -X PATCH $BASE_URL/api/v1/pages/me \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{\"display_name\": \"Updated Name\"}")

UPDATED_NAME=$(echo $UPDATE_RESPONSE | jq -r '.display_name')

if [ "$UPDATED_NAME" = "Updated Name" ]; then
  echo "✅ Profile update works"
else
  echo "❌ Profile update failed"
  exit 1
fi

# Step 7: Test user search
echo "7️⃣  Testing user search..."
SEARCH_RESPONSE=$(curl -s "$BASE_URL/api/v1/pages/search?query=test&limit=10")
USERS_COUNT=$(echo $SEARCH_RESPONSE | jq '.users | length')

if [ "$USERS_COUNT" -gt 0 ]; then
  echo "✅ User search works ($USERS_COUNT users found)"
else
  echo "❌ User search failed"
  exit 1
fi

# Step 8: Test public profile view
echo "8️⃣  Testing public profile view..."
PUBLIC_PROFILE=$(curl -s $BASE_URL/api/v1/pages/$USERNAME)
PUBLIC_USERNAME=$(echo $PUBLIC_PROFILE | jq -r '.username')

if [ "$PUBLIC_USERNAME" = "$USERNAME" ]; then
  echo "✅ Public profile view works"
else
  echo "❌ Public profile view failed"
  exit 1
fi

echo ""
echo "=================================="
echo "🎉 All tests passed!"
echo "=================================="