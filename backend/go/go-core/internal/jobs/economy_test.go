package jobs

import (
	"context"
	"fmt"
	"math"
	"os"
	"testing"

	"kudos/go-core/internal/config"

	"github.com/jackc/pgx/v5/pgxpool"
)

func TestStipendsNeverExceedPool(t *testing.T) {
	stipend := rules(t, "closed").Stipend
	everyoneGetsBonuses := make([]StipendRecipient, 1000)
	for i := range everyoneGetsBonuses {
		everyoneGetsBonuses[i] = StipendRecipient{TokensEarnedLastWeek: 1}
	}
	nobodyDoes := make([]StipendRecipient, 1000)
	for i := range nobodyDoes {
		nobodyDoes[i] = StipendRecipient{WeeksSinceSignup: 5}
	}
	for _, recipients := range [][]StipendRecipient{everyoneGetsBonuses, nobodyDoes} {
		for _, pool := range []float64{10, 333.33, 10000, 1e6} {
			base, scale := stipendRates(pool, recipients, stipend)
			paid := 0.0
			for _, r := range recipients {
				engagement, newUser := r.bonuses(scale, stipend)
				paid += base + engagement + newUser
			}
			if base < 0 || paid > pool*0.80+1e-6 {
				t.Errorf("pool %.2f: base %.2f, paid %.2f, budget %.2f", pool, base, paid, pool*0.80)
			}
		}
	}
}

// Needs a database loaded with schema.sql. Run packages one at a time, they share it:
// TEST_DATABASE_URL=postgres://... go test -p 1 ./...
func TestWeeklyJobsConserveTokens(t *testing.T) {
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

	// Balances chosen to produce half-cent taxes; pool far too small for full bonuses.
	for i, balance := range []float64{0, 50.55, 200, 300.10, 777.77, 1500.01, 4321.09} {
		if _, err := db.Exec(ctx, `INSERT INTO accounts (phone_number, phone_verified_at, token_balance, weeks_since_signup)
			VALUES ($1, NOW(), $2, $3)`, fmt.Sprintf("+1666000000%d", i), balance, i); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := db.Exec(ctx, `UPDATE system_state SET total_tokens_in_government_pool = 12.34`); err != nil {
		t.Fatal(err)
	}

	state := func() (total, pool float64) {
		t.Helper()
		if err := db.QueryRow(ctx, `SELECT (SELECT SUM(token_balance) FROM accounts) + total_tokens_in_government_pool,
			total_tokens_in_government_pool FROM system_state WHERE id = 1`).Scan(&total, &pool); err != nil {
			t.Fatal(err)
		}
		return total, pool
	}
	before, _ := state()

	cfg := &config.Config{Economy: rules(t, "closed")}
	for week := 1; week <= 3; week++ {
		tax, err := NewTaxService(db, cfg).RunTaxCollection(ctx)
		if err != nil || len(tax.Errors) > 0 {
			t.Fatalf("week %d tax: %v %v", week, err, tax.Errors)
		}
		stipend, err := NewStipendService(db, cfg).RunStipendDistribution(ctx)
		if err != nil || len(stipend.Errors) > 0 {
			t.Fatalf("week %d stipend: %v %v", week, err, stipend.Errors)
		}
		total, pool := state()
		if math.Abs(total-before) > 0.005 {
			t.Errorf("week %d: total tokens %.2f, want %.2f", week, total, before)
		}
		if pool < 0 {
			t.Errorf("week %d: pool overdrawn at %.2f", week, pool)
		}
	}
}
