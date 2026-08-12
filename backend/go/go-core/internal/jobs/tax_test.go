package jobs

import (
	"math"
	"testing"
)

func TestGetTaxBracketBoundaries(t *testing.T) {
	s := &TaxService{}

	cases := []struct {
		balance float64
		name    string
		rate    float64
	}{
		{0, "Exempt", 0.0},
		{199.99, "Exempt", 0.0},
		{200, "Low", 0.05}, // inclusive lower bound
		{499.99, "Low", 0.05},
		{500, "Medium", 0.10},
		{999.99, "Medium", 0.10},
		{1000, "High", 0.15},
		{1999.99, "High", 0.15},
		{2000, "Ultra", 0.20},
		{50000, "Ultra", 0.20},
	}
	for _, c := range cases {
		got := s.getTaxBracket(c.balance)
		if got.Name != c.name {
			t.Errorf("balance %.2f → bracket %q, want %q", c.balance, got.Name, c.name)
		}
		if math.Abs(got.Rate-c.rate) > 1e-9 {
			t.Errorf("balance %.2f → rate %.4f, want %.4f", c.balance, got.Rate, c.rate)
		}
	}
}

// Above the top bracket's ceiling the loop finds no match and must still fall
// through to Ultra rather than returning a zero-value bracket (0% tax).
func TestGetTaxBracketAboveTopCeiling(t *testing.T) {
	s := &TaxService{}
	got := s.getTaxBracket(1e12)
	if got.Name != "Ultra" {
		t.Errorf("very large balance → %q, want Ultra", got.Name)
	}
	if got.Rate != 0.20 {
		t.Errorf("very large balance → rate %.4f, want 0.20", got.Rate)
	}
}

// KNOWN ISSUE (characterization test — documents current behaviour, not desired
// behaviour). A negative balance matches no bracket, so getTaxBracket falls
// through to its default and returns Ultra/20%. Not reachable today because
// getTaxableAccounts only selects balance >= 200, and collectTaxFromAccount
// skips amounts under 0.01 — so a negative balance would compute a negative tax
// and be dropped. Worth a guard if that query ever changes.
func TestGetTaxBracketNegativeBalanceFallsThroughToUltra(t *testing.T) {
	s := &TaxService{}
	got := s.getTaxBracket(-100)
	if got.Name != "Ultra" {
		t.Errorf("negative balance → %q; behaviour changed, revisit this test", got.Name)
	}
}

// Taxation is progressive: a richer account never pays a lower rate.
func TestTaxRateIsMonotonicInBalance(t *testing.T) {
	s := &TaxService{}
	prev := -1.0
	for balance := 0.0; balance <= 5000; balance += 25 {
		rate := s.getTaxBracket(balance).Rate
		if rate < prev {
			t.Fatalf("rate fell at balance %.0f: %.4f after %.4f", balance, rate, prev)
		}
		prev = rate
	}
}

// KNOWN ISSUE (characterization test). Each bracket applies its rate to the
// *entire* balance rather than only to the slice above the threshold, so every
// bracket edge is a cliff: crossing it can leave an account worse off than it
// was one token earlier. At the 500 boundary, gaining 10 tokens costs 15.5.
//
// True marginal taxation (tax only the amount above each threshold) removes the
// cliff. That is an economic design decision, so this test pins the current
// behaviour rather than asserting the fix.
func TestTaxBracketBoundariesAreCliffs(t *testing.T) {
	s := &TaxService{}
	after := func(balance float64) float64 {
		return balance - balance*s.getTaxBracket(balance).Rate
	}

	cliffs := []struct{ below, above float64 }{
		{199, 200},
		{499, 500},
		{999, 1000},
		{1999, 2000},
	}
	for _, c := range cliffs {
		if after(c.above) >= after(c.below) {
			t.Errorf("no cliff at %.0f (below=%.2f above=%.2f) — if taxation was made "+
				"marginal, delete this test and enable monotonicity instead",
				c.above, after(c.below), after(c.above))
		}
	}
}

// Within a single bracket, earning more always leaves you with more.
func TestPostTaxBalanceIsMonotonicWithinBrackets(t *testing.T) {
	s := &TaxService{}
	for _, br := range taxBrackets {
		hi := math.Min(br.MaxBalance, 10000)
		prev := -1.0
		for balance := br.MinBalance; balance < hi; balance += 1 {
			after := balance - balance*br.Rate
			if after < prev-1e-9 {
				t.Fatalf("in bracket %s, post-tax balance fell at %.0f: %.4f after %.4f",
					br.Name, balance, after, prev)
			}
			prev = after
			if s.getTaxBracket(balance).Name != br.Name {
				t.Fatalf("balance %.0f resolved to bracket %q, expected %q",
					balance, s.getTaxBracket(balance).Name, br.Name)
			}
		}
	}
}

func TestTaxBracketsAreContiguousAndOrdered(t *testing.T) {
	for i := 1; i < len(taxBrackets); i++ {
		prev, cur := taxBrackets[i-1], taxBrackets[i]
		if cur.MinBalance != prev.MaxBalance {
			t.Errorf("gap or overlap between %s (max %.2f) and %s (min %.2f)",
				prev.Name, prev.MaxBalance, cur.Name, cur.MinBalance)
		}
		if cur.Rate <= prev.Rate {
			t.Errorf("rate not increasing: %s %.4f then %s %.4f",
				prev.Name, prev.Rate, cur.Name, cur.Rate)
		}
	}
	if taxBrackets[0].MinBalance != 0 {
		t.Errorf("first bracket starts at %.2f, want 0", taxBrackets[0].MinBalance)
	}
	for _, b := range taxBrackets {
		if b.Rate < 0 || b.Rate > 1 {
			t.Errorf("bracket %s has nonsensical rate %.4f", b.Name, b.Rate)
		}
	}
}

func TestTaxAmountMatchesBracketRate(t *testing.T) {
	s := &TaxService{}
	cases := []struct{ balance, want float64 }{
		{100, 0},
		{300, 15},   // 5%
		{800, 80},   // 10%
		{1500, 225}, // 15%
		{3000, 600}, // 20%
	}
	for _, c := range cases {
		got := c.balance * s.getTaxBracket(c.balance).Rate
		if math.Abs(got-c.want) > 1e-9 {
			t.Errorf("tax on %.2f = %.4f, want %.4f", c.balance, got, c.want)
		}
	}
}
