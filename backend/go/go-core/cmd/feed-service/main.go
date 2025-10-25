package main

import (
	"fmt"
	"log"
	"net"
	"os"
	"os/signal"
	"syscall"

	"kudos/go-core/internal/config"
	"kudos/go-core/internal/db"
	"kudos/go-core/internal/feed"
	pb "kudos/go-core/pkg/grpc/feed"

	"google.golang.org/grpc"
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

	// Initialize gRPC server
	grpcServer := grpc.NewServer()

	// Register feed service
	feedHandler := feed.NewHandler(database.Pool)
	pb.RegisterFeedServiceServer(grpcServer, feedHandler)

	// Enable reflection for development
	reflection.Register(grpcServer)

	// Start gRPC server - FIXED: Explicitly use port 50052
	port := os.Getenv("FEED_PORT")
	if port == "" {
		port = "50052" // Match gateway expectation
	}

	listener, err := net.Listen("tcp", fmt.Sprintf(":%s", port))
	if err != nil {
		log.Fatalf("❌ Failed to listen: %v", err)
	}

	log.Printf("✅ Feed Service running on port %s", port)
	log.Println("📡 gRPC endpoints available:")
	log.Println("   - GetGlobalFeed")
	log.Println("   - GetPersonalizedFeed")
	log.Println("   - GetTrendingPosts")

	// Handle graceful shutdown
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, os.Interrupt, syscall.SIGTERM)

	go func() {
		<-quit
		log.Println("🛑 Shutting down Feed Service...")
		grpcServer.GracefulStop()
		log.Println("✅ Feed Service stopped gracefully")
	}()

	// Start serving
	if err := grpcServer.Serve(listener); err != nil {
		log.Fatalf("❌ Failed to serve: %v", err)
	}
}
