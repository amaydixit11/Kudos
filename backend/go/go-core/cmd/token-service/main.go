package main

import (
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"syscall"

	"kudos/go-core/internal/config"
	"kudos/go-core/internal/db"
	"kudos/go-core/internal/token"
	pb "kudos/go-core/pkg/grpc/token"

	"google.golang.org/grpc"
	"google.golang.org/grpc/reflection"
)

func main() {
	log.Println("🚀 Starting Kudos Token Service (gRPC)...")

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

	// Register token service
	tokenService := token.NewService(database.Pool, cfg)
	tokenHandler := token.NewGrpcHandler(tokenService)
	pb.RegisterTokenServiceServer(grpcServer, tokenHandler)

	// Enable reflection for development
	reflection.Register(grpcServer)

	// Start gRPC server
	port := os.Getenv("TOKEN_PORT")
	if port == "" {
		port = "50051"
	}

	listener, err := net.Listen("tcp", fmt.Sprintf(":%s", port))
	if err != nil {
		log.Fatalf("❌ Failed to listen: %v", err)
	}

	log.Printf("✅ Token Service (gRPC) running on port %s", port)
	log.Println("📡 gRPC endpoints available:")
	log.Println("   - SpendTokens")
	log.Println("   - UnlikeContent")
	log.Println("   - GetBalance")
	log.Println("   - GetTransactionHistory")
	log.Println("   - GetCommentCost")
	log.Println("   - ChargeComment")

	// Handle graceful shutdown
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, os.Interrupt, syscall.SIGTERM)

	go func() {
		<-quit
		log.Println("🛑 Shutting down Token Service...")
		grpcServer.GracefulStop()
		log.Println("✅ Token Service stopped gracefully")
	}()

	// Start health check server in goroutine
	go func() {
		mux := http.NewServeMux()
		mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
			w.WriteHeader(http.StatusOK)
			w.Write([]byte(`{"status":"healthy"}`))
		})
		
		log.Printf("🏥 Health check available on port 8085")
		if err := http.ListenAndServe(":8085", mux); err != nil {
			log.Printf("⚠️ Health check server failed: %v", err)
		}
	}()

	// Start serving
	if err := grpcServer.Serve(listener); err != nil {
		log.Fatalf("❌ Failed to serve: %v", err)
	}
}
