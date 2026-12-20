package jobs

import (
	"context"
	"os"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"
)

// Needs a database, see TestWeeklyJobsConserveTokens.
func TestPostsMoveThroughQueuesByAge(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL not set")
	}
	ctx := context.Background()
	db, err := pgxpool.New(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()

	var account, page string
	if err := db.QueryRow(ctx, `INSERT INTO accounts (phone_number, phone_verified_at) VALUES ('+16670000000', NOW()) RETURNING account_id`).Scan(&account); err != nil {
		t.Fatal(err)
	}
	if err := db.QueryRow(ctx, `INSERT INTO pages (account_id, username, display_name) VALUES ($1, 'queue_test', 'Q') RETURNING page_id`, account).Scan(&page); err != nil {
		t.Fatal(err)
	}

	for _, c := range []struct {
		name               string
		queue, hours, want int
		tokensToday        float64
	}{
		{"new post with no tokens stays hot", QueueHot, 1, QueueHot, 0},
		{"hot ends after 2 days", QueueHot, 49, QueueWarm, 0},
		{"a busy post stays hot", QueueHot, 49, QueueHot, 60},
		{"warm outlives a quiet day", QueueWarm, 48, QueueWarm, 0},
		{"warm ends", QueueWarm, 12*24 + 1, QueueCold, 0},
		{"a revived post goes back to hot", QueueWarm, 48, QueueHot, 60},
		{"cold outlives a quiet week", QueueCold, 8 * 24, QueueCold, 0},
		{"cold ends", QueueCold, 42*24 + 1, QueueFrozen, 0},
	} {
		var post string
		if err := db.QueryRow(ctx, `INSERT INTO posts (page_id, account_id, content, queue_level, queue_entered_at)
			VALUES ($1, $2, $3, $4, NOW() - $5 * INTERVAL '1 hour') RETURNING post_id`, page, account, c.name, c.queue, c.hours).Scan(&post); err != nil {
			t.Fatal(err)
		}
		if c.tokensToday > 0 {
			if _, err := db.Exec(ctx, `INSERT INTO token_transactions (spender_account_id, target_type, target_id, tokens_spent,
				tokens_to_creator, tokens_to_government, tokens_burned, can_unlike_until) VALUES ($1, 'post', $2, $3, $3, 0, 0, NOW())`,
				account, post, c.tokensToday); err != nil {
				t.Fatal(err)
			}
		}
		if _, err := NewQueueService(db, nil).UpdateQueues(ctx); err != nil {
			t.Fatal(err)
		}
		var got int
		if err := db.QueryRow(ctx, `SELECT queue_level FROM posts WHERE post_id = $1`, post).Scan(&got); err != nil {
			t.Fatal(err)
		}
		if got != c.want {
			t.Errorf("%s: queue %d, want %d", c.name, got, c.want)
		}
	}
}
