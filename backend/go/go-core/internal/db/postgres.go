package db

import (
	"context"
	"fmt"
	"os"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

type DB struct {
	Pool *pgxpool.Pool
}

func Connect(databaseURL string) (*DB, error) {
	config, err := pgxpool.ParseConfig(databaseURL)
	if err != nil {
		return nil, fmt.Errorf("failed to parse database URL: %w", err)
	}

	// ENHANCED: Different pool sizes based on service type
	serviceType := os.Getenv("SERVICE_TYPE") // "jobs", "api", "gateway"

	if serviceType == "jobs" {
		// Jobs service needs larger pool for batch operations
		config.MaxConns = 50
		config.MinConns = 10
		config.MaxConnIdleTime = 10 * time.Minute // Shorter for jobs
	} else {
		// API services use standard pool
		config.MaxConns = 25
		config.MinConns = 5
		config.MaxConnIdleTime = 30 * time.Minute
	}

	// Common settings
	config.MaxConnLifetime = time.Hour
	config.HealthCheckPeriod = time.Minute
	config.ConnConfig.ConnectTimeout = 10 * time.Second

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	pool, err := pgxpool.NewWithConfig(ctx, config)
	if err != nil {
		return nil, fmt.Errorf("failed to create connection pool: %w", err)
	}

	// Test connection
	if err := pool.Ping(ctx); err != nil {
		return nil, fmt.Errorf("failed to ping database: %w", err)
	}

	fmt.Printf("✅ Database connected (MaxConns: %d, MinConns: %d)\n",
		config.MaxConns, config.MinConns)

	return &DB{Pool: pool}, nil
}

func (db *DB) Close() {
	if db.Pool != nil {
		db.Pool.Close()
		fmt.Println("Database connection closed")
	}
}

func (db *DB) HealthCheck(ctx context.Context) error {
	return db.Pool.Ping(ctx)
}

// GetPoolStats returns current pool statistics
func (db *DB) GetPoolStats() *pgxpool.Stat {
	return db.Pool.Stat()
}
