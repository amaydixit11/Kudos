package token

import (
	"context"
	"math"
	"os"
	"testing"

	"kudos/go-core/internal/config"
	"kudos/go-core/internal/economy"

	"github.com/jackc/pgx/v5/pgxpool"
)

// Needs an empty database loaded with schema.sql. Run packages one at a time, they share it:
// TEST_DATABASE_URL=postgres://... go test -p 1 ./...
func TestTokenServiceMovesGovernmentPool(t *testing.T) {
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

	id := func(sql string, args ...any) string {
		t.Helper()
		var v string
		if err := db.QueryRow(ctx, sql, args...).Scan(&v); err != nil {
			t.Fatal(err)
		}
		return v
	}
	pool := func() float64 {
		t.Helper()
		var v float64
		if err := db.QueryRow(ctx, `SELECT total_tokens_in_government_pool FROM system_state WHERE id = 1`).Scan(&v); err != nil {
			t.Fatal(err)
		}
		return v
	}

	checkCounts := func(when string, wantPeople, wantEarned float64) {
		t.Helper()
		var people, earned float64
		if err := db.QueryRow(ctx, `SELECT unique_spenders_count::float8, total_tokens_earned::float8
			FROM posts JOIN pages USING (page_id) WHERE username = 'pool_test'`).Scan(&people, &earned); err != nil {
			t.Fatal(err)
		}
		if people != wantPeople || earned != wantEarned {
			t.Errorf("after %s: %v people, %v earned, want %v and %v", when, people, earned, wantPeople, wantEarned)
		}
	}

	const newAccount = `INSERT INTO accounts (phone_number, phone_verified_at) VALUES ($1, NOW()) RETURNING account_id::text`
	spender := id(newAccount, "+15550000001")
	creator := id(newAccount, "+15550000002")
	page := id(`INSERT INTO pages (account_id, username, display_name) VALUES ($1, 'pool_test', 'Pool Test') RETURNING page_id::text`, creator)
	post := id(`INSERT INTO posts (account_id, page_id, content) VALUES ($1, $2, 'hi') RETURNING post_id::text`, creator, page)

	rules, err := economy.Load("closed")
	if err != nil {
		t.Fatal(err)
	}
	s := NewService(db, &config.Config{Economy: rules, UnlikeWindow: 5, CommentCost: 0.5, PostCost: 1})
	before := pool()

	spent, err := s.SpendTokens(ctx, &SpendTokensRequest{AccountID: spender, TargetType: "post", TargetID: post, Amount: 10})
	if err != nil {
		t.Fatal(err)
	}
	if got := pool() - before; math.Abs(got-4) > 1e-9 {
		t.Errorf("pool moved by %.2f after a 10-token spend, want 4", got)
	}
	checkCounts("like", 1, 6)

	if _, err := s.Unlike(ctx, &UnlikeRequest{AccountID: spender, TransactionID: spent.TransactionID}); err != nil {
		t.Fatal(err)
	}
	if got := pool() - before; math.Abs(got) > 1e-9 {
		t.Errorf("pool is off by %.2f after unlike, want 0", got)
	}
	checkCounts("unlike", 0, 0)

	for i := 0; i < 3; i++ { // 2 free comments a day, the third is paid
		if _, err := s.ChargeForComment(ctx, spender); err != nil {
			t.Fatal(err)
		}
	}
	if got := pool() - before; math.Abs(got-0.5) > 1e-9 {
		t.Errorf("pool moved by %.2f after one paid comment, want 0.5", got)
	}

	var free []bool
	for i := 0; i < 2; i++ { // 1 free post a day, the second is paid
		wasFree, err := s.ChargeForPost(ctx, spender)
		if err != nil {
			t.Fatal(err)
		}
		free = append(free, wasFree)
	}
	if !free[0] || free[1] {
		t.Errorf("posts were free: %v, want [true false]", free)
	}
	if got := pool() - before; math.Abs(got-1.5) > 1e-9 {
		t.Errorf("pool moved by %.2f after one paid comment and one paid post, want 1.5", got)
	}
}
