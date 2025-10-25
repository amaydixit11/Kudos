// internal/feed/cache.go
package feed

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"time"

	"kudos/go-core/internal/config"

	"github.com/redis/go-redis/v9"
)

// Cache handles feed caching with Redis
type Cache struct {
	client *redis.Client
	ctx    context.Context
}

func NewCache(cfg *config.Config) *Cache {
	// Parse Redis URL from config or use defaults
	redisURL := cfg.RedisURL
	if redisURL == "" {
		redisURL = "redis://localhost:6379/0"
	}

	opt, err := redis.ParseURL(redisURL)
	if err != nil {
		log.Printf("⚠️ Failed to parse Redis URL, using in-memory cache: %v", err)
		return &Cache{
			client: nil,
			ctx:    context.Background(),
		}
	}

	client := redis.NewClient(opt)

	// Test connection
	ctx := context.Background()
	if err := client.Ping(ctx).Err(); err != nil {
		log.Printf("⚠️ Redis connection failed, using in-memory cache: %v", err)
		return &Cache{
			client: nil,
			ctx:    ctx,
		}
	}

	log.Println("✅ Redis cache connected")

	return &Cache{
		client: client,
		ctx:    ctx,
	}
}

// Get retrieves a value from cache
func (c *Cache) Get(key string) interface{} {
	if c.client == nil {
		return nil // No cache available
	}

	val, err := c.client.Get(c.ctx, key).Result()
	if err == redis.Nil {
		return nil // Cache miss
	}
	if err != nil {
		log.Printf("Cache get error: %v", err)
		return nil
	}

	// Deserialize based on key prefix
	var result interface{}

	if err := json.Unmarshal([]byte(val), &result); err != nil {
		log.Printf("Cache unmarshal error: %v", err)
		return nil
	}

	return result
}

// Set stores a value in cache with TTL
func (c *Cache) Set(key string, value interface{}, ttl time.Duration) error {
	if c.client == nil {
		return nil // No cache available
	}

	// Serialize value
	data, err := json.Marshal(value)
	if err != nil {
		return fmt.Errorf("cache marshal error: %w", err)
	}

	// Store in Redis
	return c.client.Set(c.ctx, key, data, ttl).Err()
}

// Delete removes a key from cache
func (c *Cache) Delete(key string) error {
	if c.client == nil {
		return nil
	}

	return c.client.Del(c.ctx, key).Err()
}

// DeletePattern removes all keys matching pattern
func (c *Cache) DeletePattern(pattern string) error {
	if c.client == nil {
		return nil
	}

	iter := c.client.Scan(c.ctx, 0, pattern, 0).Iterator()

	var keys []string
	for iter.Next(c.ctx) {
		keys = append(keys, iter.Val())
	}

	if err := iter.Err(); err != nil {
		return err
	}

	if len(keys) > 0 {
		return c.client.Del(c.ctx, keys...).Err()
	}

	return nil
}

// Clear removes all cache entries
func (c *Cache) Clear() error {
	if c.client == nil {
		return nil
	}

	// Clear all feed-related keys
	patterns := []string{
		"feed:global:*",
		"feed:personal:*",
		"feed:trending:*",
		"feed:queue:*",
		"post:score:*",
	}

	for _, pattern := range patterns {
		if err := c.DeletePattern(pattern); err != nil {
			log.Printf("Failed to clear pattern %s: %v", pattern, err)
		}
	}

	return nil
}

// InvalidatePostCache invalidates cache for a specific post
func (c *Cache) InvalidatePostCache(postID string) error {
	patterns := []string{
		"feed:global:*",
		"feed:trending:*",
		fmt.Sprintf("post:score:%s", postID),
	}

	for _, pattern := range patterns {
		if err := c.DeletePattern(pattern); err != nil {
			return err
		}
	}

	return nil
}

// InvalidateUserCache invalidates personalized cache for a user
func (c *Cache) InvalidateUserCache(accountID string) error {
	pattern := fmt.Sprintf("feed:personal:%s:*", accountID)
	return c.DeletePattern(pattern)
}

// Close closes the Redis connection
func (c *Cache) Close() error {
	if c.client == nil {
		return nil
	}

	return c.client.Close()
}

// GetStats returns cache statistics
func (c *Cache) GetStats() map[string]interface{} {
	if c.client == nil {
		return map[string]interface{}{
			"enabled": false,
		}
	}

	info, err := c.client.Info(c.ctx, "stats").Result()
	if err != nil {
		return map[string]interface{}{
			"enabled": true,
			"error":   err.Error(),
		}
	}

	return map[string]interface{}{
		"enabled": true,
		"info":    info,
	}
}
