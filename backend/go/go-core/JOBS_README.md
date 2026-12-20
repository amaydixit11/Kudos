# Jobs Service (Go)

Automated economic functions for the Kudos platform. Handles decay, taxation, stipend distribution, and queue management.

## 🚀 Features

### 1. **Decay System**
- Runs every 24 hours at 2 AM UTC
- Applies 2% weekly decay to posts without recent engagement
- Archives posts when tokens drop below 1
- Tracks all decay events in database

### 2. **Tax Collection**
- Runs every Sunday at 12 AM UTC
- Progressive taxation, each rate applied only to the slice in its range:
  - 0-200 tokens: **0% (Exempt)**
  - 200-500 tokens: **5%**
  - 500-1000 tokens: **10%**
  - 1000-2000 tokens: **15%**
  - 2000+ tokens: **20%**
- Collected taxes go to government pool

### 3. **Stipend Distribution**
- Runs every Sunday at 1 AM UTC (after tax)
- Distributes 80% of government pool: bonuses first (at most half), the rest equally
- **Engagement Bonus**: +10 tokens if earned anything last week
- **New User Bonus**: +20 tokens for first 4 weeks
- Universal basic income for all accounts

### 4. **Queue Management (MLFQ)**
- Runs every hour
- Multi-Level Feedback Queue system:
  - **Queue 0 (Hot)**: New posts, highest visibility
  - **Queue 1 (Warm)**: Active posts
  - **Queue 2 (Cold)**: Declining posts
  - **Queue 3 (Frozen)**: Archive
- Promotes/demotes based on engagement

## 📁 Project Structure

```
services/go-core/
├── cmd/
│   └── jobs-service/
│       └── main.go              # Entry point
├── internal/
│   ├── jobs/
│   │   ├── scheduler.go         # Job scheduling
│   │   ├── decay.go             # Decay implementation
│   │   ├── tax.go               # Tax collection
│   │   ├── stipend.go           # Stipend distribution
│   │   └── queue.go             # Queue management
│   ├── config/
│   │   └── config.go            # Configuration
│   └── db/
│       └── postgres.go          # Database connection
├── Dockerfile
├── Makefile
├── .env.example
└── README.md
```

---

## 🛠️ Setup

### Prerequisites

- Go 1.21+
- PostgreSQL 15+
- Running database with Kudos schema

### Installation

```bash
# 1. Navigate to go-core directory
cd services/go-core

# 2. Copy environment file
cp .env.example .env

# 3. Edit .env
nano .env

# 4. Install dependencies
make deps

# 5. Build the service
make build

# 6. Run the service
make run
```

### Environment Variables

```bash
# .env
PORT=4004
DATABASE_URL="postgresql://user:pass@localhost:5432/kudos?sslmode=disable"
NODE_ENV=development

# Optional: Override defaults
ECONOMY=closed               # Rules file in internal/economy/rules, same for token-service
DECAY_RATE=0.02              # 2% weekly
TAX_DAY=0                    # 0 = Sunday
STIPEND_DAY=0                # 0 = Sunday
QUEUE_UPDATE_INTERVAL=1      # Hours
```

---

## 📊 Job Details

### Decay Job

**Schedule**: Every 24 hours at 2 AM UTC

**Logic**:
1. Find all posts with tokens > 0 and no engagement in 7+ days
2. Apply 2% decay to each post
3. Archive posts with < 1 token
4. Record decay events
5. Update system state (tokens burned)

**Example Output**:
```
🔄 Starting decay job...
✅ Decay job completed in 3.2s
   - Posts processed: 1,234
   - Tokens decayed: 456.78
   - Posts archived: 45
```

---

### Tax Collection Job

**Schedule**: Every Sunday at 12 AM UTC

**Logic**:
1. Find all accounts with balance ≥ 200 tokens
2. Calculate progressive tax based on balance
3. Deduct tax from each account
4. Add to government pool
5. Create tax collection records

**Tax Brackets**:
```go
Balance          Rate    Example Tax
< 200            0%      0 tokens
200-500          5%      250 → 2.5 tokens
500-1000         10%     750 → 40 tokens
1000-2000        15%     1500 → 140 tokens
2000+            20%     3000 → 415 tokens
```

**Example Output**:
```
💰 Starting tax collection...
✅ Tax collection completed in 2.1s
   - Accounts taxed: 567
   - Total collected: 12,345.67 tokens
   - Added to government pool: 12,345.67
```

---

### Stipend Distribution Job

**Schedule**: Every Sunday at 1 AM UTC (1 hour after tax)

**Logic**:
1. Get government pool balance
2. Scale bonuses down if they need more than half of 80% of the pool
3. Split the rest equally as the base stipend
4. Add engagement bonus (+10) and new user bonus (+20, first 4 weeks), scaled
5. Distribute to all accounts
6. Create stipend records
7. Deduct from government pool

**Bonus Calculation**:
```
Budget: Gov Pool × 0.80
Scale: min(1, (Budget / 2) / all bonuses)
Base Stipend: (Budget - all bonuses × Scale) / Accounts
+ Engagement Bonus: +10 × Scale if earned > 0 last week
+ New User Bonus: +20 × Scale if account age ≤ 4 weeks
= Total Stipend
```

**Example**:
```
Government Pool: 10,000 tokens
Active Accounts: 1,000
Bonuses wanted: 234 × 10 + 123 × 20 = 4,800 tokens
Scale: 4,000 / 4,800 = 0.833
Base Stipend: 4 tokens per account

User A (new, earned 50 last week):
  4 + 8.33 (engagement) + 16.66 (new user) = 28.99 tokens

User B (old, earned 0):
  4 tokens

User C (new, earned 0):
  4 + 16.66 (new user) = 20.66 tokens
```

**Example Output**:
```
💸 Starting stipend distribution...
✅ Stipend distribution completed in 4.5s
   - Accounts paid: 1,000
   - Total distributed: 7,998.40 tokens
   - Average per account: 8.00
   - Engagement bonuses: 234
   - New user bonuses: 123
```

---

### Queue Management Job

**Schedule**: Every hour

**Logic**:
1. Get all active posts (queue 0-2)
2. Calculate engagement velocity (tokens/hour)
3. Apply MLFQ rules:
   - **Promote** if velocity > threshold
   - **Demote** if velocity < threshold or time expired
   - **Archive** if tokens < 1
4. Update visibility scores

**Queue Rules**:

**Queue 0 (Hot)** - Max 24 hours
- Promote: N/A (already top)
- Demote: velocity < 0.1 OR 24+ hours
- Visibility: Highest

**Queue 1 (Warm)** - Max 72 hours
- Promote: velocity > 2.0
- Demote: velocity < 0.1 OR 72+ hours OR no tokens in 24h
- Visibility: High

**Queue 2 (Cold)** - Max 168 hours (1 week)
- Promote: velocity > 1.0
- Demote: N/A
- Archive: 168+ hours OR no tokens in 7 days
- Visibility: Low

**Queue 3 (Frozen)** - Archive
- Permanent (tokens < 1)
- Visibility: None

**Example Output**:
```
📊 Updating queue levels...
✅ Queue update completed in 1.8s
   - Posts promoted: 23
   - Posts demoted: 67
   - Posts archived: 12
```

---

## 🧪 Testing

### Run All Tests
```bash
make test
```

### Test Individual Jobs
```bash
# Test decay
make test-decay

# Test tax
make test-tax

# Test stipend
make test-stipend

# Test queue
make test-queue
```

### Manual Testing

#### 1. Test Decay Job
```bash
# Insert test post with old tokens
psql $DATABASE_URL <<EOF
INSERT INTO posts (post_id, page_id, account_id, content, total_tokens_received, last_token_received_at)
VALUES (uuid_generate_v4(), 'page-id', 'account-id', 'Test post', 100, NOW() - INTERVAL '10 days');
EOF

# Run decay job manually
go run cmd/jobs-service/main.go --run-decay-once

# Check decay was applied
psql $DATABASE_URL -c "SELECT post_id, total_tokens_received, tokens_lost_to_decay FROM posts WHERE content = 'Test post';"
```

#### 2. Test Tax Collection
```bash
# Create test account with high balance
psql $DATABASE_URL <<EOF
UPDATE accounts SET token_balance = 1500 WHERE account_id = 'test-account-id';
EOF

# Run tax job manually
go run cmd/jobs-service/main.go --run-tax-once

# Check tax was collected
psql $DATABASE_URL -c "SELECT * FROM tax_collections WHERE account_id = 'test-account-id' ORDER BY collected_at DESC LIMIT 1;"
```

#### 3. Test Stipend Distribution
```bash
# Check government pool
psql $DATABASE_URL -c "SELECT total_tokens_in_government_pool FROM system_state;"

# Run stipend job manually
go run cmd/jobs-service/main.go --run-stipend-once

# Check stipend was distributed
psql $DATABASE_URL -c "SELECT * FROM stipend_distributions ORDER BY distributed_at DESC LIMIT 5;"
```

---

## 🐛 Troubleshooting

### Job Not Running

**Check logs**:
```bash
# Docker logs
docker logs -f kudos-jobs-service

# Local logs
tail -f logs/jobs-service.log
```

**Check database connection**:
```bash
psql $DATABASE_URL -c "SELECT 1;"
```

**Check job schedule**:
```go
// In main.go, add debug logging
log.Printf("Next decay run: %s", nextDecayRun)
log.Printf("Next tax run: %s", nextTaxRun)
```

---

### Jobs Running But Not Processing

**Check for active posts/accounts**:
```sql
-- Posts eligible for decay
SELECT COUNT(*) FROM posts 
WHERE deleted_at IS NULL 
  AND total_tokens_received > 0 
  AND last_token_received_at < NOW() - INTERVAL '7 days';

-- Accounts eligible for tax
SELECT COUNT(*) FROM accounts WHERE token_balance >= 200;

-- Accounts eligible for stipend
SELECT COUNT(*) FROM accounts;
```

**Check system state**:
```sql
SELECT * FROM system_state;
```

---

### Performance Issues

**If jobs are slow**:

1. **Check database indexes**:
```sql
-- Decay job indexes
CREATE INDEX IF NOT EXISTS idx_posts_decay 
  ON posts(last_decay_applied_at, total_tokens_received) 
  WHERE deleted_at IS NULL AND total_tokens_received > 0;

-- Tax job indexes
CREATE INDEX IF NOT EXISTS idx_accounts_balance 
  ON accounts(token_balance DESC) 
  WHERE token_balance > 0;
```

2. **Adjust concurrency**:
```go
// In decay.go, tax.go, stipend.go
const maxConcurrent = 100  // Increase from 50
```

3. **Monitor query performance**:
```sql
-- Enable query logging
ALTER DATABASE kudos SET log_min_duration_statement = 1000; -- Log queries > 1s
```

---

## 📈 Monitoring

### Key Metrics

**Track in Prometheus/Grafana**:
- Jobs execution time
- Jobs success/failure rate
- Tokens decayed per run
- Tax collected per run
- Stipend distributed per run
- Queue transitions per hour

### Database Queries

**Check last job runs**:
```sql
SELECT 
    last_tax_collection_at,
    last_stipend_distribution_at,
    last_decay_run_at,
    last_queue_update_at
FROM system_state;
```

**Check recent events**:
```sql
-- Recent decay events
SELECT * FROM decay_events ORDER BY applied_at DESC LIMIT 10;

-- Recent tax collections
SELECT * FROM tax_collections ORDER BY collected_at DESC LIMIT 10;

-- Recent stipend distributions
SELECT * FROM stipend_distributions ORDER BY distributed_at DESC LIMIT 10;
```

**Token supply tracking**:
```sql
SELECT 
    total_tokens_in_circulation,
    total_tokens_in_government_pool,
    total_tokens_burned
FROM system_state;
```

---

## 🚀 Deployment

### Docker Deployment

```bash
# Build image
make docker-build

# Run container
docker run -d \
  --name kudos-jobs-service \
  -p 4004:4004 \
  -e DATABASE_URL="postgresql://..." \
  --restart unless-stopped \
  kudos-jobs-service:latest

# Check logs
docker logs -f kudos-jobs-service
```

### Docker Compose

```yaml
version: '3.9'
services:
  jobs-service:
    build: ./services/go-core
    command: /jobs-service
    environment:
      - DATABASE_URL=${DATABASE_URL}
      - PORT=4004
    depends_on:
      - postgres
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:4004/health"]
      interval: 30s
      timeout: 10s
      retries: 3
```

### Kubernetes Deployment

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: jobs-service
spec:
  replicas: 1  # Only 1 replica for jobs
  selector:
    matchLabels:
      app: jobs-service
  template:
    metadata:
      labels:
        app: jobs-service
    spec:
      containers:
      - name: jobs-service
        image: kudos-jobs-service:latest
        ports:
        - containerPort: 4004
        env:
        - name: DATABASE_URL
          valueFrom:
            secretKeyRef:
              name: kudos-secrets
              key: database-url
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
            port: 4004
          initialDelaySeconds: 30
          periodSeconds: 10
```

---

## 🔧 Configuration

### Customizing Job Schedules

Edit `internal/jobs/scheduler.go`:

```go
// Change decay to run at 3 AM
nextRun := getNextScheduledTime(3, 0)

// Change tax to run on Friday
func getNextFriday(hour, minute int) time.Time {
    // Implementation
}
```

### Customizing Economic Parameters

Edit `internal/config/config.go`:

```go
// Increase decay rate to 5%
DecayRate: 0.05,
```

Like split, tax and stipend rules live in `internal/economy/rules/*.yaml`. Copy one, change it,
compare it with the others, then rebuild and start both services with `ECONOMY=<file name>`:

```bash
cd internal/economy
uv run kudos_sim.py                  # compare every economy
uv run kudos_sim.py closed my_idea   # compare two
```

---

## 📝 Notes

### Important Considerations

1. **Single Instance**: Only run ONE instance of jobs service
   - Jobs are scheduled, not event-driven
   - Multiple instances will cause duplicate processing

2. **Database Connection**: Uses pgx connection pool
   - Max 25 connections
   - Optimized for concurrent job processing

3. **Graceful Shutdown**: Handles SIGINT/SIGTERM
   - Allows running jobs to complete
   - Prevents partial processing

4. **Idempotency**: Jobs are idempotent
   - Safe to run multiple times same day
   - Checks last run time before processing

5. **Error Handling**: Individual errors don't stop job
   - Failed accounts/posts logged
   - Job continues processing others

---

## 🎯 Next Steps

After Jobs Service is working:

1. **Week 4: API Gateway** - Route all services
2. **Week 5: Feed Service** - Use queue data for feed
3. **Frontend Integration** - Display decay/tax/stipend info
4. **Monitoring Dashboard** - Visualize economic metrics
