// internal/jobs/scheduler.go
package jobs

import (
	"context"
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
}

func NewScheduler(db *pgxpool.Pool, cfg *config.Config) *Scheduler {
	return &Scheduler{
		db:      db,
		config:  cfg,
		decay:   NewDecayService(db, cfg),
		tax:     NewTaxService(db, cfg),
		stipend: NewStipendService(db, cfg),
		queue:   NewQueueService(db, cfg),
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
