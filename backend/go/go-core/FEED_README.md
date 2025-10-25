# Feed Service (Go)

Intelligent feed generation service using MLFQ (Multi-Level Feedback Queue) algorithm for the Kudos platform.

## Features

- ✅ **Global Feed** - MLFQ-based content prioritization
- ✅ **Personalized Feed** - Collaborative filtering recommendations
- ✅ **Trending Posts** - Real-time engagement tracking
- ✅ **Visibility Scoring** - Token-weighted ranking algorithm
- ✅ **Queue Management** - 4-level content promotion/demotion

## Architecture

```
┌─────────────────────────────────┐
│      API Gateway (Node.js)      │
└───────────────┬─────────────────┘
                │ gRPC
        ┌───────▼────────┐
        │  Feed Service  │ (Go)
        │    Port 50052  │
        └───────┬────────┘
                │
        ┌───────▼────────┐
        │   PostgreSQL   │
        └────────────────┘
```

## Queue System (MLFQ)

### Queue Levels

| Queue | Name | Duration | Visibility | Purpose |
|-------|------|----------|------------|---------|
| 0 | Hot | 0-48h | 2.0x | New viral content |
| 1 | Warm | 3-14d | 1.5x | Active discussions |
| 2 | Cold | 3-8w | 1.0x | Evergreen content |
| 3 | Frozen | Archive | 0.3x | Low engagement |

### Visibility Score Formula

```
visibility_score = (token_score × 0.5) + (recency × 0.3) + (velocity × 0.2)
```

Where:
- **token_score**: `log(1 + total_tokens_received)`
- **recency**: `1 / (1 + hours_since_creation / 24)`
- **velocity**: `tokens_received / hours_since_creation`

## API Endpoints (gRPC)

### 1. GetGlobalFeed

Returns main feed with MLFQ prioritization.

**Request:**
```protobuf
message FeedRequest {
  optional string account_id = 1;
  repeated int32 queue_levels = 2;  // [0, 1] for hot+warm
  int32 limit = 3;
  int32 offset = 4;
  optional string sort_by = 5;
}
```

**Response:**
```protobuf
message FeedResponse {
  repeated FeedPost posts = 1;
  Pagination pagination = 2;
  QueueDistribution queue_distribution = 3;
}
```

**Example (via API Gateway):**
```bash
curl http://localhost:8080/api/v1/feed/global?limit=20&queue_levels=0,1
```

### 2. GetPersonalizedFeed

Returns personalized feed based on spending behavior.

**Algorithm:**
1. Analyze user's token spending history
2. Find similar users (collaborative filtering)
3. Recommend posts those users spent on
4. Mix 50% recommendations + 50% global feed

**Example:**
```bash
curl http://localhost:8080/api/v1/feed/personalized?limit=20 \
  -H "Authorization: Bearer YOUR_JWT"
```

### 3. GetTrendingPosts

Returns posts with highest engagement velocity.

**Time Windows:**
- `hour`: Last 60 minutes
- `day`: Last 24 hours (default)
- `week`: Last 7 days

**Example:**
```bash
curl http://localhost:8080/api/v1/feed/trending?time_window=day&limit=20
```

## Running the Service

### Local Development

```bash
# 1. Set environment variables
cp .env.example .env

# 2. Generate proto files
./scripts/generate-proto.sh

# 3. Install dependencies
cd backend/go/go-core
go mod download

# 4. Run service
go run cmd/feed-service/main.go
```

Service runs on `localhost:50052`

### With Docker

```bash
docker build -t kudos-feed-service .
docker run -p 50052:50052 --env-file .env kudos-feed-service
```

## Integration with Jobs Service

The Jobs Service updates queue levels every hour:

```go
// jobs-service updates these fields
- queue_level          // 0-3 based on engagement
- visibility_score     // Recalculated hourly
- engagement_velocity  // tokens/hour
- last_queue_promotion_at
- last_queue_demotion_at
```

Feed Service reads these values for ranking.

## Performance

### Benchmarks

- **Global Feed**: ~50ms (20 posts)
- **Personalized Feed**: ~150ms (includes similarity calc)
- **Trending Posts**: ~30ms (pre-sorted by velocity)

### Optimization

1. **Database Indexes**:
   ```sql
   CREATE INDEX idx_posts_hot_feed 
   ON posts(queue_level, visibility_score DESC, created_at DESC) 
   WHERE deleted_at IS NULL AND queue_level IN (0, 1);
   ```

2. **Connection Pooling**:
   - Min: 5 connections
   - Max: 25 connections

3. **Query Optimization**:
   - LEFT JOIN LATERAL for has_spent check
   - Materialized CTEs for similar users

## Monitoring

### Health Check

```bash
curl http://localhost:50052/health
```

### Metrics (Future)

- Feed generation time (p50, p95, p99)
- Queue distribution balance
- Personalization hit rate
- Cache hit/miss ratio

## Troubleshooting

### Issue: "No posts in feed"

**Check:**
1. Are there posts in database?
2. Are posts in correct queue levels?
3. Check `deleted_at IS NULL`

```sql
SELECT queue_level, COUNT(*) 
FROM posts 
WHERE deleted_at IS NULL 
GROUP BY queue_level;
```

### Issue: "Personalized feed empty"

**Cause**: User has no spending history

**Solution**: Falls back to global feed automatically

### Issue: "gRPC connection refused"

**Check:**
1. Feed service running on port 50052?
2. API Gateway configured correctly?
3. Firewall blocking gRPC traffic?

## Next Steps

After Feed Service is complete:

1. ✅ **Backend Complete** - All services operational
2. 🎨 **Frontend** - Build React/Next.js UI
3. 🧪 **Testing** - Integration + E2E tests
4. 🚀 **Deployment** - Docker + K8s setup
5. 📊 **Monitoring** - Prometheus + Grafana