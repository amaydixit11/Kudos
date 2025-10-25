// cmd/feed-service/main.go
package main

import (
	"context"
	"fmt"
	"log"
	"net"
	"os"
	"os/signal"
	"syscall"

	"kudos/go-core/internal/config"
	"kudos/go-core/internal/db"
	"kudos/go-core/internal/feed"
	pb "kudos/go-core/pkg/proto/feed"

	"google.golang.org/grpc"
	"google.golang.org/grpc/health"
	"google.golang.org/grpc/health/grpc_health_v1"
	"google.golang.org/grpc/reflection"
)

func main() {
	log.Println("🚀 Starting Kudos Feed Service...")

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

	// Initialize cache (Redis)
	cache := feed.NewCache(cfg)
	defer cache.Close()
	log.Println("✅ Cache connected")

	// Initialize feed service
	feedService := feed.NewService(database.Pool, cfg, cache)
	log.Println("✅ Feed service initialized")

	// Create gRPC server
	grpcServer := grpc.NewServer(
		grpc.MaxRecvMsgSize(10*1024*1024), // 10MB
		grpc.MaxSendMsgSize(10*1024*1024),
	)

	// Register feed service
	pb.RegisterFeedServiceServer(grpcServer, feedService)

	// Register health check
	healthServer := health.NewServer()
	grpc_health_v1.RegisterHealthServer(grpcServer, healthServer)
	healthServer.SetServingStatus("feed.FeedService", grpc_health_v1.HealthCheckResponse_SERVING)

	// Enable reflection for debugging
	reflection.Register(grpcServer)

	// Start gRPC server
	port := cfg.FeedServicePort
	if port == "" {
		port = "50052"
	}

	listener, err := net.Listen("tcp", fmt.Sprintf(":%s", port))
	if err != nil {
		log.Fatalf("❌ Failed to listen on port %s: %v", port, err)
	}

	log.Printf("✅ Feed Service listening on port %s", port)
	log.Printf("📊 Configuration:")
	log.Printf("   - Hot Queue: %.0f%% of feed", cfg.FeedConfig.HotQueuePercentage*100)
	log.Printf("   - Warm Queue: %.0f%% of feed", cfg.FeedConfig.WarmQueuePercentage*100)
	log.Printf("   - Cache TTL: %v", cfg.FeedConfig.CacheTTL)

	// Start server in goroutine
	go func() {
		if err := grpcServer.Serve(listener); err != nil {
			log.Fatalf("❌ Failed to serve: %v", err)
		}
	}()

	// Start background jobs
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	go startBackgroundJobs(ctx, feedService, cfg)

	// Wait for interrupt signal
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, os.Interrupt, syscall.SIGTERM)
	<-quit

	log.Println("🛑 Shutting down Feed Service...")
	grpcServer.GracefulStop()
	log.Println("✅ Feed Service stopped gracefully")
}

// startBackgroundJobs runs periodic tasks
func startBackgroundJobs(ctx context.Context, service *feed.Service, cfg *config.Config) {
	// Recalculate visibility scores every 5 minutes
	go service.RunPeriodicScoreUpdate(ctx)

	// Update engagement velocities every 10 minutes
	go service.RunPeriodicVelocityUpdate(ctx)

	// Clear expired cache entries every hour
	go service.RunCacheCleaner(ctx)

	log.Println("✅ Background jobs started")
}
