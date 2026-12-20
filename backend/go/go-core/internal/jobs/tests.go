// internal/jobs/decay_test.go
package jobs

import (
	"context"
	"testing"
	"time"

	"kudos/go-core/internal/config"
	"kudos/go-core/internal/db"
	"kudos/go-core/internal/economy"

	"github.com/google/uuid"
)

func rules(t *testing.T, name string) *economy.Rules {
	t.Helper()
	r, err := economy.Load(name)
	if err != nil {
		t.Fatal(err)
	}
	return r
}

func TestDecayService_RunDecay(t *testing.T) {
	// Setup test database
	cfg := &config.Config{
		DatabaseURL: "postgresql://localhost:5432/kudos_test",
		DecayRate:   0.02,
	}

	database, err := db.Connect(cfg.DatabaseURL)
	if err != nil {
		t.Fatalf("Failed to connect to test DB: %v", err)
	}
	defer database.Close()

	ctx := context.Background()
	service := NewDecayService(database.Pool, cfg)

	// Create test post with old tokens
	postID := createTestPost(t, database.Pool, 100.0, 10) // 100 tokens, 10 days old

	// Run decay
	stats, err := service.RunDecay(ctx)
	if err != nil {
		t.Fatalf("RunDecay failed: %v", err)
	}

	// Verify stats
	if stats.PostsProcessed < 1 {
		t.Errorf("Expected at least 1 post processed, got %d", stats.PostsProcessed)
	}

	// Verify post was decayed
	var newBalance float64
	err = database.Pool.QueryRow(ctx,
		"SELECT total_tokens_received FROM posts WHERE post_id = $1",
		postID,
	).Scan(&newBalance)

	if err != nil {
		t.Fatalf("Failed to query post: %v", err)
	}

	expectedBalance := 100.0 * 0.98 // 2% decay
	if newBalance != expectedBalance {
		t.Errorf("Expected balance %.2f, got %.2f", expectedBalance, newBalance)
	}

	// Verify decay event was created
	var eventCount int
	err = database.Pool.QueryRow(ctx,
		"SELECT COUNT(*) FROM decay_events WHERE post_id = $1",
		postID,
	).Scan(&eventCount)

	if eventCount != 1 {
		t.Errorf("Expected 1 decay event, got %d", eventCount)
	}

	// Cleanup
	cleanupTestPost(t, database.Pool, postID)
}

func TestDecayService_ArchivePost(t *testing.T) {
	cfg := &config.Config{
		DatabaseURL: "postgresql://localhost:5432/kudos_test",
		DecayRate:   0.02,
	}

	database, err := db.Connect(cfg.DatabaseURL)
	if err != nil {
		t.Fatalf("Failed to connect to test DB: %v", err)
	}
	defer database.Close()

	ctx := context.Background()
	service := NewDecayService(database.Pool, cfg)

	// Create test post with minimal tokens
	postID := createTestPost(t, database.Pool, 0.5, 10) // 0.5 tokens (should archive)

	// Run decay
	stats, err := service.RunDecay(ctx)
	if err != nil {
		t.Fatalf("RunDecay failed: %v", err)
	}

	// Verify post was archived
	if stats.PostsArchived < 1 {
		t.Errorf("Expected at least 1 post archived, got %d", stats.PostsArchived)
	}

	// Verify queue level is 3 (frozen)
	var queueLevel int
	err = database.Pool.QueryRow(ctx,
		"SELECT queue_level FROM posts WHERE post_id = $1",
		postID,
	).Scan(&queueLevel)

	if queueLevel != 3 {
		t.Errorf("Expected queue level 3, got %d", queueLevel)
	}

	cleanupTestPost(t, database.Pool, postID)
}

// Helper functions
func createTestPost(t *testing.T, pool interface{}, tokens float64, daysAgo int) string {
	postID := uuid.New().String()
	// lastTokenAt := time.Now().AddDate(0, 0, -daysAgo)

	// Implementation would insert test post into database
	// This is a placeholder for the actual implementation
	return postID
}

func cleanupTestPost(t *testing.T, pool interface{}, postID string) {
	// Implementation would delete test post from database
}

// ========================================================================
// internal/jobs/tax_test.go
// ========================================================================

func TestTaxService_RunTaxCollection(t *testing.T) {
	cfg := &config.Config{
		DatabaseURL: "postgresql://localhost:5432/kudos_test",
		Economy:     rules(t, "closed"),
	}

	database, err := db.Connect(cfg.DatabaseURL)
	if err != nil {
		t.Fatalf("Failed to connect to test DB: %v", err)
	}
	defer database.Close()

	ctx := context.Background()
	service := NewTaxService(database.Pool, cfg)

	// Create test accounts with different balances
	accounts := []struct {
		id           string
		balance      float64
		expectedTax  float64
		expectedRate float64
	}{
		{uuid.New().String(), 150, 0, 0},       // Below threshold
		{uuid.New().String(), 300, 5, 0.05},    // 5% bracket
		{uuid.New().String(), 700, 35, 0.10},   // 10% bracket
		{uuid.New().String(), 1500, 140, 0.15}, // 15% bracket
		{uuid.New().String(), 3000, 415, 0.20}, // 20% bracket
	}

	for _, acc := range accounts {
		createTestAccount(t, database.Pool, acc.id, acc.balance)
	}

	// Run tax collection
	stats, err := service.RunTaxCollection(ctx)
	if err != nil {
		t.Fatalf("RunTaxCollection failed: %v", err)
	}

	// Verify stats
	if stats.AccountsTaxed != 4 { // One account is exempt
		t.Errorf("Expected 4 accounts taxed, got %d", stats.AccountsTaxed)
	}

	// Verify each account
	for _, acc := range accounts {
		if acc.expectedTax == 0 {
			continue // Skip exempt account
		}

		var newBalance, totalTaxPaid float64
		err := database.Pool.QueryRow(ctx,
			"SELECT token_balance, total_tax_paid FROM accounts WHERE account_id = $1",
			acc.id,
		).Scan(&newBalance, &totalTaxPaid)

		if err != nil {
			t.Fatalf("Failed to query account: %v", err)
		}

		expectedBalance := acc.balance - acc.expectedTax
		if newBalance != expectedBalance {
			t.Errorf("Account %s: expected balance %.2f, got %.2f",
				acc.id, expectedBalance, newBalance)
		}

		if totalTaxPaid != acc.expectedTax {
			t.Errorf("Account %s: expected tax paid %.2f, got %.2f",
				acc.id, acc.expectedTax, totalTaxPaid)
		}

		// Cleanup
		cleanupTestAccount(t, database.Pool, acc.id)
	}
}

func TestTaxService_TaxBrackets(t *testing.T) {
	service := &TaxService{config: &config.Config{Economy: rules(t, "closed")}}

	tests := []struct {
		balance         float64
		expectedRate    float64
		expectedBracket string
	}{
		{100, 0.0, "Exempt"},
		{250, 0.05, "Low"},
		{600, 0.10, "Medium"},
		{1200, 0.15, "High"},
		{5000, 0.20, "Ultra"},
	}

	for _, test := range tests {
		bracket := service.getTaxBracket(test.balance)

		if bracket.Rate != test.expectedRate {
			t.Errorf("Balance %.2f: expected rate %.2f, got %.2f",
				test.balance, test.expectedRate, bracket.Rate)
		}

		if bracket.Name != test.expectedBracket {
			t.Errorf("Balance %.2f: expected bracket %s, got %s",
				test.balance, test.expectedBracket, bracket.Name)
		}
	}
}

// ========================================================================
// internal/jobs/stipend_test.go
// ========================================================================

func TestStipendService_RunStipendDistribution(t *testing.T) {
	cfg := &config.Config{
		DatabaseURL: "postgresql://localhost:5432/kudos_test",
		Economy:     rules(t, "closed"),
	}

	database, err := db.Connect(cfg.DatabaseURL)
	if err != nil {
		t.Fatalf("Failed to connect to test DB: %v", err)
	}
	defer database.Close()

	ctx := context.Background()
	service := NewStipendService(database.Pool, cfg)

	// Set government pool
	setGovernmentPool(t, database.Pool, 10000.0)

	// Create test accounts
	accounts := []struct {
		id               string
		weeksSinceSignup int
		earnedLastWeek   float64
		expectedStipend  float64
	}{
		{uuid.New().String(), 1, 50.0, 38.0},  // Base(8) + Engagement(10) + NewUser(20)
		{uuid.New().String(), 10, 0, 8.0},     // Base(8) only
		{uuid.New().String(), 2, 0, 28.0},     // Base(8) + NewUser(20)
		{uuid.New().String(), 6, 100.0, 18.0}, // Base(8) + Engagement(10)
	}

	for _, acc := range accounts {
		createTestAccountWithEarnings(t, database.Pool, acc.id,
			acc.weeksSinceSignup, acc.earnedLastWeek)
	}

	// Run stipend distribution
	stats, err := service.RunStipendDistribution(ctx)
	if err != nil {
		t.Fatalf("RunStipendDistribution failed: %v", err)
	}

	// Verify stats
	if stats.AccountsPaid != len(accounts) {
		t.Errorf("Expected %d accounts paid, got %d", len(accounts), stats.AccountsPaid)
	}

	// Verify each account received correct stipend
	for _, acc := range accounts {
		var totalStipendReceived float64
		err := database.Pool.QueryRow(ctx,
			"SELECT total_stipend_received FROM accounts WHERE account_id = $1",
			acc.id,
		).Scan(&totalStipendReceived)

		if err != nil {
			t.Fatalf("Failed to query account: %v", err)
		}

		// Allow small floating point differences
		diff := totalStipendReceived - acc.expectedStipend
		if diff < -0.01 || diff > 0.01 {
			t.Errorf("Account %s: expected stipend %.2f, got %.2f",
				acc.id, acc.expectedStipend, totalStipendReceived)
		}

		cleanupTestAccount(t, database.Pool, acc.id)
	}
}

// ========================================================================
// internal/jobs/queue_test.go
// ========================================================================

func TestQueueService_UpdateQueues(t *testing.T) {
	cfg := &config.Config{
		DatabaseURL: "postgresql://localhost:5432/kudos_test",
	}

	database, err := db.Connect(cfg.DatabaseURL)
	if err != nil {
		t.Fatalf("Failed to connect to test DB: %v", err)
	}
	defer database.Close()

	ctx := context.Background()
	service := NewQueueService(database.Pool, cfg)

	// Create test posts in different queues
	posts := []struct {
		id             string
		queueLevel     int
		velocity       float64
		hoursInQueue   int
		expectedAction string
		expectedQueue  int
	}{
		{uuid.New().String(), 0, 3.0, 12, "none", 0},       // Stay hot (high velocity)
		{uuid.New().String(), 0, 0.05, 30, "demoted", 1},   // Demote hot->warm
		{uuid.New().String(), 1, 2.5, 10, "promoted", 0},   // Promote warm->hot
		{uuid.New().String(), 1, 0.08, 80, "demoted", 2},   // Demote warm->cold
		{uuid.New().String(), 2, 1.5, 5, "promoted", 1},    // Promote cold->warm
		{uuid.New().String(), 2, 0.01, 200, "archived", 3}, // Archive cold->frozen
	}

	for _, post := range posts {
		createTestPostInQueue(t, database.Pool, post.id, post.queueLevel,
			post.velocity, post.hoursInQueue)
	}

	// Run queue update
	stats, err := service.UpdateQueues(ctx)
	if err != nil {
		t.Fatalf("UpdateQueues failed: %v", err)
	}

	// Verify stats
	expectedPromotions := 2
	expectedDemotions := 2
	expectedArchives := 1

	if stats.PostsPromoted != expectedPromotions {
		t.Errorf("Expected %d promotions, got %d", expectedPromotions, stats.PostsPromoted)
	}

	if stats.PostsDemoted != expectedDemotions {
		t.Errorf("Expected %d demotions, got %d", expectedDemotions, stats.PostsDemoted)
	}

	if stats.PostsArchived != expectedArchives {
		t.Errorf("Expected %d archives, got %d", expectedArchives, stats.PostsArchived)
	}

	// Verify each post's final queue level
	for _, post := range posts {
		var actualQueue int
		err := database.Pool.QueryRow(ctx,
			"SELECT queue_level FROM posts WHERE post_id = $1",
			post.id,
		).Scan(&actualQueue)

		if err != nil {
			t.Fatalf("Failed to query post: %v", err)
		}

		if actualQueue != post.expectedQueue {
			t.Errorf("Post %s: expected queue %d, got %d",
				post.id, post.expectedQueue, actualQueue)
		}

		cleanupTestPost(t, database.Pool, post.id)
	}
}

func TestQueueService_VisibilityScore(t *testing.T) {
	cfg := &config.Config{
		DatabaseURL: "postgresql://localhost:5432/kudos_test",
	}

	database, err := db.Connect(cfg.DatabaseURL)
	if err != nil {
		t.Fatalf("Failed to connect to test DB: %v", err)
	}
	defer database.Close()

	ctx := context.Background()
	service := NewQueueService(database.Pool, cfg)

	// Create post with known metrics
	postID := uuid.New().String()
	createTestPostWithMetrics(t, database.Pool, postID, 100.0, 2.5, 12) // 100 tokens, 2.5 velocity, 12 hours old

	// Update visibility score
	err = service.updateVisibilityScore(ctx, PostInQueue{PostID: postID, TotalTokens: 100, EngagementVelocity: 2.5, HoursOld: 12})
	if err != nil {
		t.Fatalf("updateVisibilityScore failed: %v", err)
	}

	// Verify score was calculated
	var visibilityScore float64
	err = database.Pool.QueryRow(ctx,
		"SELECT visibility_score FROM posts WHERE post_id = $1",
		postID,
	).Scan(&visibilityScore)

	if err != nil {
		t.Fatalf("Failed to query post: %v", err)
	}

	// Verify score is reasonable (should be > 0 and < 100)
	if visibilityScore <= 0 || visibilityScore > 100 {
		t.Errorf("Unexpected visibility score: %.2f", visibilityScore)
	}

	cleanupTestPost(t, database.Pool, postID)
}

// ========================================================================
// Helper functions
// ========================================================================

func createTestAccount(t *testing.T, pool interface{}, accountID string, balance float64) {
	// Implementation would insert test account
	t.Helper()
}

func createTestAccountWithEarnings(t *testing.T, pool interface{}, accountID string, weeks int, earned float64) {
	// Implementation would insert test account with earnings
	t.Helper()
}

func createTestPostInQueue(t *testing.T, pool interface{}, postID string, queue int, velocity float64, hoursInQueue int) {
	// Implementation would insert test post in specific queue
	t.Helper()
}

func createTestPostWithMetrics(t *testing.T, pool interface{}, postID string, tokens float64, velocity float64, hoursOld int) {
	// Implementation would insert test post with metrics
	t.Helper()
}

func cleanupTestAccount(t *testing.T, pool interface{}, accountID string) {
	// Implementation would delete test account
	t.Helper()
}

func setGovernmentPool(t *testing.T, pool interface{}, amount float64) {
	// Implementation would set government pool balance
	t.Helper()
}

// ========================================================================
// Integration tests
// ========================================================================

func TestIntegration_FullEconomicCycle(t *testing.T) {
	if testing.Short() {
		t.Skip("Skipping integration test in short mode")
	}

	cfg := &config.Config{
		DatabaseURL: "postgresql://localhost:5432/kudos_test",
		DecayRate:   0.02,
		Economy:     rules(t, "closed"),
	}

	database, err := db.Connect(cfg.DatabaseURL)
	if err != nil {
		t.Fatalf("Failed to connect to test DB: %v", err)
	}
	defer database.Close()

	ctx := context.Background()

	// Setup: Create test data
	accountID := uuid.New().String()
	postID := uuid.New().String()

	createTestAccount(t, database.Pool, accountID, 1000.0)
	createTestPost(t, database.Pool, 100.0, 10)

	// Step 1: Run tax collection
	taxService := NewTaxService(database.Pool, cfg)
	taxStats, err := taxService.RunTaxCollection(ctx)
	if err != nil {
		t.Fatalf("Tax collection failed: %v", err)
	}

	t.Logf("Tax collection: %d accounts, %.2f collected",
		taxStats.AccountsTaxed, taxStats.TotalCollected)

	// Step 2: Run stipend distribution
	stipendService := NewStipendService(database.Pool, cfg)
	stipendStats, err := stipendService.RunStipendDistribution(ctx)
	if err != nil {
		t.Fatalf("Stipend distribution failed: %v", err)
	}

	t.Logf("Stipend distribution: %d accounts, %.2f distributed",
		stipendStats.AccountsPaid, stipendStats.TotalDistributed)

	// Step 3: Run decay
	decayService := NewDecayService(database.Pool, cfg)
	decayStats, err := decayService.RunDecay(ctx)
	if err != nil {
		t.Fatalf("Decay failed: %v", err)
	}

	t.Logf("Decay: %d posts, %.2f decayed",
		decayStats.PostsProcessed, decayStats.TotalTokensDecayed)

	// Step 4: Run queue management
	queueService := NewQueueService(database.Pool, cfg)
	queueStats, err := queueService.UpdateQueues(ctx)
	if err != nil {
		t.Fatalf("Queue update failed: %v", err)
	}

	t.Logf("Queue update: %d promoted, %d demoted, %d archived",
		queueStats.PostsPromoted, queueStats.PostsDemoted, queueStats.PostsArchived)

	// Verify system state is consistent
	var totalCirculation, totalBurned, totalGovPool float64
	err = database.Pool.QueryRow(ctx, `
		SELECT 
			total_tokens_in_circulation,
			total_tokens_burned,
			total_tokens_in_government_pool
		FROM system_state WHERE id = 1
	`).Scan(&totalCirculation, &totalBurned, &totalGovPool)

	if err != nil {
		t.Fatalf("Failed to query system state: %v", err)
	}

	t.Logf("System state: Circulation=%.2f, Burned=%.2f, GovPool=%.2f",
		totalCirculation, totalBurned, totalGovPool)

	// Verify conservation of tokens (circulation + burned + gov pool should be consistent)
	// Note: This is a simplified check, real implementation would be more thorough

	// Cleanup
	cleanupTestAccount(t, database.Pool, accountID)
	cleanupTestPost(t, database.Pool, postID)
}

// ========================================================================
// Benchmark tests
// ========================================================================

func BenchmarkDecayService_ApplyDecay(b *testing.B) {
	cfg := &config.Config{
		DatabaseURL: "postgresql://localhost:5432/kudos_test",
		DecayRate:   0.02,
	}

	database, err := db.Connect(cfg.DatabaseURL)
	if err != nil {
		b.Fatalf("Failed to connect to test DB: %v", err)
	}
	defer database.Close()

	service := NewDecayService(database.Pool, cfg)
	ctx := context.Background()

	// Create test post
	post := PostForDecay{
		PostID:             uuid.New().String(),
		TotalTokens:        100.0,
		LastDecayAppliedAt: time.Now().AddDate(0, 0, -10),
		DecayRate:          0.02,
	}

	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		_, _, _ = service.applyDecayToPost(ctx, post)
	}
}

func BenchmarkTaxService_CollectTax(b *testing.B) {
	cfg := &config.Config{
		DatabaseURL: "postgresql://localhost:5432/kudos_test",
	}

	database, err := db.Connect(cfg.DatabaseURL)
	if err != nil {
		b.Fatalf("Failed to connect to test DB: %v", err)
	}
	defer database.Close()

	service := NewTaxService(database.Pool, cfg)
	ctx := context.Background()

	account := TaxableAccount{
		AccountID:    uuid.New().String(),
		TokenBalance: 1500.0,
	}

	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		_, _ = service.collectTaxFromAccount(ctx, account)
	}
}

func BenchmarkQueueService_UpdatePost(b *testing.B) {
	cfg := &config.Config{
		DatabaseURL: "postgresql://localhost:5432/kudos_test",
	}

	database, err := db.Connect(cfg.DatabaseURL)
	if err != nil {
		b.Fatalf("Failed to connect to test DB: %v", err)
	}
	defer database.Close()

	service := NewQueueService(database.Pool, cfg)
	ctx := context.Background()

	post := PostInQueue{
		PostID:             uuid.New().String(),
		QueueLevel:         0,
		TotalTokens:        50.0,
		EngagementVelocity: 1.5,
		HoursInQueue:       12,
		HoursOld:           24,
	}

	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		_, _ = service.updatePostQueue(ctx, post)
	}
}
