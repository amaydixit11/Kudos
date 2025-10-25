package main

import (
	"fmt"
	"log"
	"os"
	"os/signal"
	"syscall"

	"kudos/go-core/internal/config"
	"kudos/go-core/internal/db"
	"kudos/go-core/internal/token"
	"kudos/go-core/pkg/middleware"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
	"github.com/gofiber/fiber/v2/middleware/logger"
	"github.com/gofiber/fiber/v2/middleware/recover"
)

func main() {
	// Load configuration
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("Failed to load config: %v", err)
	}

	// Connect to database
	database, err := db.Connect(cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}
	defer database.Close()

	// Initialize Fiber app
	app := fiber.New(fiber.Config{
		AppName:      "Kudos Token Service",
		ErrorHandler: customErrorHandler,
	})

	// Global middlewares
	app.Use(recover.New())
	app.Use(logger.New(logger.Config{
		Format: "[${time}] ${status} - ${method} ${path} (${latency})\n",
	}))
	app.Use(cors.New(cors.Config{
		AllowOrigins: "*",
		AllowHeaders: "Origin, Content-Type, Accept, Authorization",
		AllowMethods: "GET, POST, PUT, DELETE, OPTIONS",
	}))

	// Health check endpoint
	app.Get("/health", func(c *fiber.Ctx) error {
		// Check database connection
		if err := database.HealthCheck(c.Context()); err != nil {
			return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
				"status":   "unhealthy",
				"service":  "token-service",
				"database": "disconnected",
				"error":    err.Error(),
			})
		}

		return c.JSON(fiber.Map{
			"status":   "healthy",
			"service":  "token-service",
			"database": "connected",
		})
	})

	// Initialize token service
	tokenService := token.NewService(database.Pool, cfg)
	tokenHandler := token.NewHandler(tokenService)

	// Protected routes (require authentication)
	api := app.Group("/api/v1/tokens")
	api.Use(middleware.AuthMiddleware(cfg.JWTSecret))

	tokenHandler.RegisterRoutes(app)

	// Start server
	port := fmt.Sprintf(":%s", cfg.ServerPort)
	log.Printf("🚀 Token Service starting on port %s", cfg.ServerPort)
	log.Printf("📊 Environment: %s", cfg.Environment)
	log.Printf("💰 Token Economics:")
	log.Printf("   - Creator Share: %.0f%%", cfg.CreatorShare*100)
	log.Printf("   - Government Share: %.0f%%", cfg.GovernmentShare*100)
	log.Printf("   - Burn Share: %.0f%%", cfg.BurnShare*100)
	log.Printf("   - Unlike Window: %d minutes", cfg.UnlikeWindow)

	// Graceful shutdown
	go func() {
		if err := app.Listen(port); err != nil {
			log.Fatalf("Failed to start server: %v", err)
		}
	}()

	// Wait for interrupt signal
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, os.Interrupt, syscall.SIGTERM)
	<-quit

	log.Println("🛑 Shutting down server...")
	if err := app.Shutdown(); err != nil {
		log.Fatalf("Server shutdown error: %v", err)
	}

	log.Println("✅ Server stopped gracefully")
}

// Custom error handler
func customErrorHandler(c *fiber.Ctx, err error) error {
	code := fiber.StatusInternalServerError

	if e, ok := err.(*fiber.Error); ok {
		code = e.Code
	}

	return c.Status(code).JSON(fiber.Map{
		"error":   "Server Error",
		"message": err.Error(),
		"status":  code,
	})
}
