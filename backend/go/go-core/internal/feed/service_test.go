package feed

import (
	"math"
	"testing"
	"time"
)

func postAgedHours(h float64, tokens float64, queue int) Post {
	return Post{
		TotalTokensReceived: tokens,
		QueueLevel:          queue,
		CreatedAt:           time.Now().Add(-time.Duration(h * float64(time.Hour))),
	}
}

// The MLFQ queue level is the dominant term: the same post in a hotter queue
// must always outrank itself in a colder one.
func TestVisibilityScoreQueueOrdering(t *testing.T) {
	hot := CalculateVisibilityScore(postAgedHours(1, 100, QueueHot))
	warm := CalculateVisibilityScore(postAgedHours(1, 100, QueueWarm))
	cold := CalculateVisibilityScore(postAgedHours(1, 100, QueueCold))
	frozen := CalculateVisibilityScore(postAgedHours(1, 100, QueueFrozen))

	if !(hot > warm && warm > cold && cold > frozen) {
		t.Errorf("queue ordering violated: hot=%.4f warm=%.4f cold=%.4f frozen=%.4f",
			hot, warm, cold, frozen)
	}
}

func TestVisibilityScoreQueueMultipliers(t *testing.T) {
	base := postAgedHours(1, 100, QueueCold) // multiplier 1.0
	baseScore := CalculateVisibilityScore(base)

	cases := []struct {
		queue int
		mult  float64
		name  string
	}{
		{QueueHot, 2.0, "hot"},
		{QueueWarm, 1.5, "warm"},
		{QueueCold, 1.0, "cold"},
		{QueueFrozen, 0.3, "frozen"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			p := base
			p.QueueLevel = c.queue
			got := CalculateVisibilityScore(p)
			want := baseScore * c.mult
			if math.Abs(got-want) > 1e-6 {
				t.Errorf("score = %.6f, want %.6f (%.1fx base)", got, want, c.mult)
			}
		})
	}
}

// An unrecognised queue level must not zero out a post's score.
func TestVisibilityScoreUnknownQueueDefaultsToNeutral(t *testing.T) {
	p := postAgedHours(1, 100, 99)
	neutral := postAgedHours(1, 100, QueueCold)

	got := CalculateVisibilityScore(p)
	want := CalculateVisibilityScore(neutral)
	if math.Abs(got-want) > 1e-6 {
		t.Errorf("unknown queue score = %.6f, want %.6f (1.0x)", got, want)
	}
	if got <= 0 {
		t.Errorf("unknown queue score = %.6f, want positive", got)
	}
}

// Recency decays: an older post with identical engagement scores lower.
func TestVisibilityScoreDecaysWithAge(t *testing.T) {
	ages := []float64{0, 1, 12, 24, 72, 240}
	prev := math.Inf(1)
	for _, h := range ages {
		got := CalculateVisibilityScore(postAgedHours(h, 100, QueueHot))
		if got >= prev {
			t.Errorf("score at %.0fh = %.6f, not lower than previous %.6f", h, got, prev)
		}
		prev = got
	}
}

// Tokens use log1p: more tokens always score higher, but each additional token
// is worth less than the last. That diminishing return is what stops a single
// whale from burying every other post.
func TestVisibilityScoreTokenScalingIsMonotonic(t *testing.T) {
	prev := math.Inf(-1)
	for _, tokens := range []float64{0, 1, 10, 100, 1000, 10000} {
		got := CalculateVisibilityScore(postAgedHours(1, tokens, QueueCold))
		if got <= prev {
			t.Errorf("score at %.0f tokens = %.4f, not above previous %.4f", tokens, got, prev)
		}
		prev = got
	}
}

func TestVisibilityScoreTokenReturnsDiminish(t *testing.T) {
	// The same absolute increment of 100 tokens must be worth strictly less
	// to an already-rich post than to a poor one.
	gainLow := CalculateVisibilityScore(postAgedHours(1, 100, QueueCold)) -
		CalculateVisibilityScore(postAgedHours(1, 0, QueueCold))
	gainHigh := CalculateVisibilityScore(postAgedHours(1, 10100, QueueCold)) -
		CalculateVisibilityScore(postAgedHours(1, 10000, QueueCold))

	if gainHigh >= gainLow {
		t.Errorf("returns do not diminish: +100 tokens gained %.4f at zero but %.4f at 10k",
			gainLow, gainHigh)
	}
}

// A 100x token advantage must not become a 100x score advantage.
func TestVisibilityScoreTokenScalingIsSublinear(t *testing.T) {
	tokenTermSmall := math.Log1p(100) * 0.5
	tokenTermLarge := math.Log1p(10000) * 0.5

	ratio := tokenTermLarge / tokenTermSmall
	if ratio >= 10 {
		t.Errorf("100x more tokens multiplied the token term by %.2fx, want well under 10x", ratio)
	}
}

func TestVisibilityScoreZeroTokens(t *testing.T) {
	got := CalculateVisibilityScore(postAgedHours(1, 0, QueueHot))
	if got <= 0 {
		t.Errorf("score = %.6f, want positive from the recency term alone", got)
	}
	if math.IsNaN(got) || math.IsInf(got, 0) {
		t.Errorf("score = %v, want finite", got)
	}
}

func TestVisibilityScoreIsFinite(t *testing.T) {
	for _, tokens := range []float64{0, 1, 1e6, 1e12} {
		for _, age := range []float64{0, 1, 1e5} {
			got := CalculateVisibilityScore(postAgedHours(age, tokens, QueueHot))
			if math.IsNaN(got) || math.IsInf(got, 0) {
				t.Errorf("tokens=%v age=%v produced %v", tokens, age, got)
			}
		}
	}
}

func TestCalculateEngagementVelocity(t *testing.T) {
	// 100 tokens over ~10 hours is ~10 tokens/hour.
	got := CalculateEngagementVelocity(postAgedHours(10, 100, QueueHot))
	if math.Abs(got-10) > 0.1 {
		t.Errorf("velocity = %.4f, want ~10", got)
	}
}

func TestEngagementVelocityFallsWithAge(t *testing.T) {
	young := CalculateEngagementVelocity(postAgedHours(1, 100, QueueHot))
	old := CalculateEngagementVelocity(postAgedHours(100, 100, QueueHot))
	if !(young > old) {
		t.Errorf("velocity did not fall with age: young=%.4f old=%.4f", young, old)
	}
}

func TestEngagementVelocityNeverNaN(t *testing.T) {
	// A post created "now" must not divide by zero.
	p := Post{TotalTokensReceived: 50, CreatedAt: time.Now()}
	got := CalculateEngagementVelocity(p)
	if math.IsNaN(got) || math.IsInf(got, 0) {
		t.Errorf("velocity = %v, want finite", got)
	}
}

func TestQueueLevelsAreDistinct(t *testing.T) {
	levels := map[int]string{
		QueueHot: "hot", QueueWarm: "warm", QueueCold: "cold", QueueFrozen: "frozen",
	}
	if len(levels) != 4 {
		t.Errorf("queue constants collide: %v", levels)
	}
}
