// internal/jobs/scheduler.go
package jobs

import (
	"context"
	"database/sql"
	"fmt"
	"log"
	"time"

	"kudos/go-core/internal/config"

	"github.com/jackc/pgx/v5/pgxpool"
)

type Scheduler struct {
	db      *pgxpool.Pool
	config  *config.Config
	decay   *DecayService
	tax     *TaxService
	stipend *StipendService
	queue   *QueueService
	healthy bool // NEW: Track health status
}

func NewScheduler(db *pgxpool.Pool, cfg *config.Config) *Scheduler {
	return &Scheduler{
		db:      db,
		config:  cfg,
		decay:   NewDecayService(db, cfg),
		tax:     NewTaxService(db, cfg),
		stipend: NewStipendService(db, cfg),
		queue:   NewQueueService(db, cfg),
		healthy: false, // Start as unhealthy
	}
}

// RunDecayJob applies token decay to posts every 24 hours
func (s *Scheduler) RunDecayJob(ctx context.Context) {
	// Calculate next run at 2 AM UTC
	nextRun := getNextScheduledTime(2, 0)

	log.Printf("⏰ Decay job will first run at: %s", nextRun.Format(time.RFC3339))

	for {
		select {
		case <-ctx.Done():
			log.Println("🛑 Decay job stopped")
			return
		case <-time.After(time.Until(nextRun)):
			log.Println("🔄 Starting decay job...")

			start := time.Now()
			stats, err := s.decay.RunDecay(ctx)
			duration := time.Since(start)

			if err != nil {
				log.Printf("❌ Decay job failed: %v", err)
			} else {
				log.Printf("✅ Decay job completed in %v", duration)
				log.Printf("   - Posts processed: %d", stats.PostsProcessed)
				log.Printf("   - Tokens decayed: %.2f", stats.TotalTokensDecayed)
				log.Printf("   - Posts archived: %d", stats.PostsArchived)
			}

			// Schedule next run (24 hours later)
			nextRun = time.Now().Add(24 * time.Hour)
			nextRun = time.Date(nextRun.Year(), nextRun.Month(), nextRun.Day(),
				2, 0, 0, 0, time.UTC)
		}
	}
}

// RunTaxJob collects progressive taxes every Sunday
func (s *Scheduler) RunTaxJob(ctx context.Context) {
	// Calculate next Sunday at 12 AM UTC
	nextRun := getNextSunday(0, 0)

	log.Printf("⏰ Tax job will first run at: %s", nextRun.Format(time.RFC3339))

	for {
		select {
		case <-ctx.Done():
			log.Println("🛑 Tax job stopped")
			return
		case <-time.After(time.Until(nextRun)):
			log.Println("💰 Starting tax collection...")

			start := time.Now()
			stats, err := s.tax.RunTaxCollection(ctx)
			duration := time.Since(start)

			if err != nil {
				log.Printf("❌ Tax collection failed: %v", err)
			} else {
				log.Printf("✅ Tax collection completed in %v", duration)
				log.Printf("   - Accounts taxed: %d", stats.AccountsTaxed)
				log.Printf("   - Total collected: %.2f tokens", stats.TotalCollected)
				log.Printf("   - Added to government pool: %.2f", stats.ToGovernmentPool)
			}

			// Schedule next Sunday
			nextRun = getNextSunday(0, 0)
		}
	}
}

// RunStipendJob distributes universal basic income every Sunday
func (s *Scheduler) RunStipendJob(ctx context.Context) {
	// Calculate next Sunday at 1 AM UTC (after tax collection)
	nextRun := getNextSunday(1, 0)

	log.Printf("⏰ Stipend job will first run at: %s", nextRun.Format(time.RFC3339))

	for {
		select {
		case <-ctx.Done():
			log.Println("🛑 Stipend job stopped")
			return
		case <-time.After(time.Until(nextRun)):
			log.Println("💸 Starting stipend distribution...")

			start := time.Now()
			stats, err := s.stipend.RunStipendDistribution(ctx)
			duration := time.Since(start)

			if err != nil {
				log.Printf("❌ Stipend distribution failed: %v", err)
			} else {
				log.Printf("✅ Stipend distribution completed in %v", duration)
				log.Printf("   - Accounts paid: %d", stats.AccountsPaid)
				log.Printf("   - Total distributed: %.2f tokens", stats.TotalDistributed)
				log.Printf("   - Average per account: %.2f", stats.AverageStipend)
				log.Printf("   - Engagement bonuses: %d", stats.EngagementBonuses)
				log.Printf("   - New user bonuses: %d", stats.NewUserBonuses)
			}

			// Schedule next Sunday
			nextRun = getNextSunday(1, 0)
		}
	}
}

// RunQueueManagementJob manages MLFQ every hour
func (s *Scheduler) RunQueueManagementJob(ctx context.Context) {
	ticker := time.NewTicker(1 * time.Hour)
	defer ticker.Stop()

	log.Println("⏰ Queue management will run every hour")

	// Run immediately on start
	s.runQueueUpdate(ctx)

	for {
		select {
		case <-ctx.Done():
			log.Println("🛑 Queue management stopped")
			return
		case <-ticker.C:
			s.runQueueUpdate(ctx)
		}
	}
}

func (s *Scheduler) runQueueUpdate(ctx context.Context) {
	log.Println("📊 Updating queue levels...")

	start := time.Now()
	stats, err := s.queue.UpdateQueues(ctx)
	duration := time.Since(start)

	if err != nil {
		log.Printf("❌ Queue update failed: %v", err)
	} else {
		log.Printf("✅ Queue update completed in %v", duration)
		log.Printf("   - Posts promoted: %d", stats.PostsPromoted)
		log.Printf("   - Posts demoted: %d", stats.PostsDemoted)
		log.Printf("   - Posts archived: %d", stats.PostsArchived)
	}
}

// Helper functions for scheduling

func getNextScheduledTime(hour, minute int) time.Time {
	now := time.Now().UTC()
	next := time.Date(now.Year(), now.Month(), now.Day(), hour, minute, 0, 0, time.UTC)

	// If time has passed today, schedule for tomorrow
	if next.Before(now) {
		next = next.Add(24 * time.Hour)
	}

	return next
}

func getNextSunday(hour, minute int) time.Time {
	now := time.Now().UTC()

	// Calculate days until next Sunday
	daysUntilSunday := (7 - int(now.Weekday())) % 7
	if daysUntilSunday == 0 {
		// Today is Sunday - check if time has passed
		targetTime := time.Date(now.Year(), now.Month(), now.Day(),
			hour, minute, 0, 0, time.UTC)
		if targetTime.After(now) {
			return targetTime
		}
		daysUntilSunday = 7 // Next Sunday
	}

	nextSunday := now.AddDate(0, 0, daysUntilSunday)
	return time.Date(nextSunday.Year(), nextSunday.Month(), nextSunday.Day(),
		hour, minute, 0, 0, time.UTC)
}

func (s *Scheduler) WaitForServicesReady(ctx context.Context) error {
	log.Println("⏳ Waiting for dependent services...")

	maxRetries := 30 // 30 attempts = 2.5 minutes
	retryDelay := 5 * time.Second

	for attempt := 1; attempt <= maxRetries; attempt++ {
		select {
		case <-ctx.Done():
			return ctx.Err()
		default:
			// Check database connectivity
			if err := s.db.Ping(ctx); err != nil {
				log.Printf("❌ Database not ready (attempt %d/%d): %v",
					attempt, maxRetries, err)
				time.Sleep(retryDelay)
				continue
			}

			// Check if required tables exist
			var tableCount int
			err := s.db.QueryRow(ctx, `
				SELECT COUNT(*) 
				FROM information_schema.tables 
				WHERE table_schema = 'public' 
				AND table_name IN ('accounts', 'posts', 'token_transactions')
			`).Scan(&tableCount)

			if err != nil || tableCount < 3 {
				log.Printf("❌ Database schema not ready (attempt %d/%d)",
					attempt, maxRetries)
				time.Sleep(retryDelay)
				continue
			}

			// All checks passed
			log.Println("✅ All services ready, starting jobs")
			s.healthy = true
			return nil
		}
	}

	return fmt.Errorf("timeout waiting for services to be ready")
}

// NEW: Health check method
func (s *Scheduler) HealthCheck(ctx context.Context) error {
	if !s.healthy {
		return fmt.Errorf("scheduler not initialized")
	}

	// Check database connection
	if err := s.db.Ping(ctx); err != nil {
		s.healthy = false
		return fmt.Errorf("database unhealthy: %w", err)
	}

	// Check last job runs aren't too old
	var lastDecay, lastQueue sql.NullTime
	err := s.db.QueryRow(ctx, `
		SELECT last_decay_run_at, last_queue_update_at 
		FROM system_state WHERE id = 1
	`).Scan(&lastDecay, &lastQueue)

	if err != nil {
		return fmt.Errorf("cannot read system state: %w", err)
	}

	// Decay should have run within last 26 hours
	if lastDecay.Valid && time.Since(lastDecay.Time) > 26*time.Hour {
		log.Printf("⚠️  Decay job hasn't run recently: %v", lastDecay.Time)
	}

	// Queue should have run within last 2 hours
	if lastQueue.Valid && time.Since(lastQueue.Time) > 2*time.Hour {
		log.Printf("⚠️  Queue job hasn't run recently: %v", lastQueue.Time)
	}

	return nil
}

// NEW: GetJobStatus returns status of all jobs
func (s *Scheduler) GetJobStatus(ctx context.Context) map[string]interface{} {
	status := make(map[string]interface{})

	var lastDecay, lastTax, lastStipend, lastQueue sql.NullTime
	err := s.db.QueryRow(ctx, `
		SELECT 
			last_decay_run_at,
			last_tax_collection_at,
			last_stipend_distribution_at,
			last_queue_update_at
		FROM system_state WHERE id = 1
	`).Scan(&lastDecay, &lastTax, &lastStipend, &lastQueue)

	if err != nil {
		status["error"] = err.Error()
		return status
	}

	status["healthy"] = s.healthy
	status["last_decay"] = formatTime(lastDecay)
	status["last_tax"] = formatTime(lastTax)
	status["last_stipend"] = formatTime(lastStipend)
	status["last_queue"] = formatTime(lastQueue)

	// Calculate next runs
	status["next_decay"] = getNextScheduledTime(2, 0).Format(time.RFC3339)
	status["next_tax"] = getNextSunday(0, 0).Format(time.RFC3339)
	status["next_stipend"] = getNextSunday(1, 0).Format(time.RFC3339)

	return status
}

func formatTime(t sql.NullTime) string {
	if !t.Valid {
		return "never"
	}
	return t.Time.Format(time.RFC3339)
}
