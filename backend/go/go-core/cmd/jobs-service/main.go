// cmd/jobs-service/main.go
package main

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"kudos/go-core/internal/config"
	"kudos/go-core/internal/db"
	"kudos/go-core/internal/jobs"
)

func main() {
	log.Println("🚀 Starting Kudos Jobs Service...")

	// Load configuration
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("❌ Failed to load config: %v", err)
	}

	// Connect to database
	database, err := db.Connect(cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("❌ Failed to connect to database: %v", err)
	}
	defer database.Close()

	log.Println("✅ Database connected")

	// Initialize job scheduler
	scheduler := jobs.NewScheduler(database.Pool, cfg)

	// Create context for graceful shutdown
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	// Wait for services (DB/Migrations) to be ready
	if err := scheduler.WaitForServicesReady(ctx); err != nil {
		log.Fatalf("❌ Services failed to become ready: %v", err)
	}

	// Start all jobs
	log.Println("📋 Starting job schedulers...")

	// Decay Job: Runs every 24 hours at 2 AM UTC
	go scheduler.RunDecayJob(ctx)
	log.Println("   ✓ Decay job scheduled (every 24 hours)")

	// Tax Job: Runs every Sunday at 12 AM UTC
	go scheduler.RunTaxJob(ctx)
	log.Println("   ✓ Tax job scheduled (every Sunday)")

	// Stipend Job: Runs every Sunday at 1 AM UTC (after tax)
	go scheduler.RunStipendJob(ctx)
	log.Println("   ✓ Stipend job scheduled (every Sunday)")

	// Queue Management: Runs every hour
	go scheduler.RunQueueManagementJob(ctx)
	log.Println("   ✓ Queue management scheduled (every hour)")

	// Health check server
	go startHealthCheckServer(cfg.ServerPort, scheduler)

	log.Printf("✅ Jobs Service running successfully")
	log.Printf("📊 Token Economics:")
	log.Printf("   - Decay Rate: %.1f%% weekly", cfg.DecayRate*100)
	log.Printf("   - Tax Collection: Every Sunday")
	log.Printf("   - Stipend Distribution: Every Sunday")

	// Wait for interrupt signal
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, os.Interrupt, syscall.SIGTERM)
	<-quit

	log.Println("🛑 Shutting down Jobs Service...")
	cancel()                    // Cancel all running jobs
	time.Sleep(2 * time.Second) // Give jobs time to finish

	log.Println("✅ Jobs Service stopped gracefully")
}

func startHealthCheckServer(port string, scheduler *jobs.Scheduler) {
	http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()

		if err := scheduler.HealthCheck(ctx); err != nil {
			w.WriteHeader(http.StatusServiceUnavailable)
			json.NewEncoder(w).Encode(map[string]string{
				"status": "unhealthy",
				"error":  err.Error(),
			})
			return
		}

		w.WriteHeader(http.StatusOK)
		json.NewEncoder(w).Encode(scheduler.GetJobStatus(ctx))
	})

	log.Printf("🏥 Health check available on port %s", port)
	http.ListenAndServe(":"+port, nil)
}
