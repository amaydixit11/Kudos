// internal/jobs/metrics.go
package jobs

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

type MetricsCollector struct {
	db *pgxpool.Pool
}

func NewMetricsCollector(db *pgxpool.Pool) *MetricsCollector {
	return &MetricsCollector{db: db}
}

// EconomicMetrics represents system-wide economic metrics
type EconomicMetrics struct {
	// Token Supply
	TotalCirculation     float64
	TotalBurned          float64
	TotalGovernmentPool  float64
	TotalLockedOnContent float64

	// User Metrics
	TotalAccounts        int
	ActiveAccountsToday  int
	TotalWealthyAccounts int // Balance > 1000

	// Content Metrics
	TotalPosts    int
	ActivePosts   int // Queue 0-2
	ArchivedPosts int // Queue 3

	// Queue Distribution
	HotQueuePosts    int // Queue 0
	WarmQueuePosts   int // Queue 1
	ColdQueuePosts   int // Queue 2
	FrozenQueuePosts int // Queue 3

	// Recent Activity
	TaxCollectedLastWeek  float64
	StipendPaidLastWeek   float64
	TokensDecayedLastWeek float64

	// Last Job Runs
	LastDecayRun            *time.Time
	LastTaxCollection       *time.Time
	LastStipendDistribution *time.Time
	LastQueueUpdate         *time.Time
}

// CollectMetrics gathers all system metrics
func (m *MetricsCollector) CollectMetrics(ctx context.Context) (*EconomicMetrics, error) {
	metrics := &EconomicMetrics{}

	// Get system state
	err := m.db.QueryRow(ctx, `
		SELECT 
			total_tokens_in_circulation,
			total_tokens_burned,
			total_tokens_in_government_pool,
			total_tokens_locked_on_content,
			total_accounts,
			active_accounts_today,
			total_posts,
			last_decay_run_at,
			last_tax_collection_at,
			last_stipend_distribution_at,
			last_queue_update_at
		FROM system_state WHERE id = 1
	`).Scan(
		&metrics.TotalCirculation,
		&metrics.TotalBurned,
		&metrics.TotalGovernmentPool,
		&metrics.TotalLockedOnContent,
		&metrics.TotalAccounts,
		&metrics.ActiveAccountsToday,
		&metrics.TotalPosts,
		&metrics.LastDecayRun,
		&metrics.LastTaxCollection,
		&metrics.LastStipendDistribution,
		&metrics.LastQueueUpdate,
	)
	if err != nil {
		return nil, err
	}

	// Get wealthy accounts
	err = m.db.QueryRow(ctx, `
		SELECT COUNT(*) FROM accounts WHERE token_balance > 1000
	`).Scan(&metrics.TotalWealthyAccounts)
	if err != nil {
		return nil, err
	}

	// Get content metrics
	err = m.db.QueryRow(ctx, `
		SELECT 
			COUNT(*) FILTER (WHERE queue_level = 0) as hot,
			COUNT(*) FILTER (WHERE queue_level = 1) as warm,
			COUNT(*) FILTER (WHERE queue_level = 2) as cold,
			COUNT(*) FILTER (WHERE queue_level = 3) as frozen,
			COUNT(*) FILTER (WHERE queue_level < 3 AND deleted_at IS NULL) as active
		FROM posts WHERE deleted_at IS NULL
	`).Scan(
		&metrics.HotQueuePosts,
		&metrics.WarmQueuePosts,
		&metrics.ColdQueuePosts,
		&metrics.FrozenQueuePosts,
		&metrics.ActivePosts,
	)
	if err != nil {
		return nil, err
	}

	metrics.ArchivedPosts = metrics.FrozenQueuePosts

	// Get recent activity
	weekAgo := time.Now().AddDate(0, 0, -7)

	// Tax collected last week
	err = m.db.QueryRow(ctx, `
		SELECT COALESCE(SUM(tokens_taxed), 0)
		FROM tax_collections
		WHERE collected_at > $1
	`, weekAgo).Scan(&metrics.TaxCollectedLastWeek)
	if err != nil {
		return nil, err
	}

	// Stipend paid last week
	err = m.db.QueryRow(ctx, `
		SELECT COALESCE(SUM(total_stipend), 0)
		FROM stipend_distributions
		WHERE distributed_at > $1
	`, weekAgo).Scan(&metrics.StipendPaidLastWeek)
	if err != nil {
		return nil, err
	}

	// Tokens decayed last week
	err = m.db.QueryRow(ctx, `
		SELECT COALESCE(SUM(tokens_decayed), 0)
		FROM decay_events
		WHERE applied_at > $1
	`, weekAgo).Scan(&metrics.TokensDecayedLastWeek)
	if err != nil {
		return nil, err
	}

	return metrics, nil
}

// GetJobHealth checks if jobs are running on schedule
func (m *MetricsCollector) GetJobHealth(ctx context.Context) (map[string]bool, error) {
	health := make(map[string]bool)

	var lastDecay, lastTax, lastStipend, lastQueue *time.Time

	err := m.db.QueryRow(ctx, `
		SELECT 
			last_decay_run_at,
			last_tax_collection_at,
			last_stipend_distribution_at,
			last_queue_update_at
		FROM system_state WHERE id = 1
	`).Scan(&lastDecay, &lastTax, &lastStipend, &lastQueue)

	if err != nil {
		return nil, err
	}

	now := time.Now()

	// Decay should run every 24 hours
	health["decay"] = lastDecay != nil && now.Sub(*lastDecay) < 26*time.Hour

	// Tax should run every 7 days
	health["tax"] = lastTax != nil && now.Sub(*lastTax) < 8*24*time.Hour

	// Stipend should run every 7 days
	health["stipend"] = lastStipend != nil && now.Sub(*lastStipend) < 8*24*time.Hour

	// Queue should run every hour
	health["queue"] = lastQueue != nil && now.Sub(*lastQueue) < 2*time.Hour

	return health, nil
}

// GetTaxBracketDistribution shows how many accounts are in each tax bracket
func (m *MetricsCollector) GetTaxBracketDistribution(ctx context.Context) (map[string]int, error) {
	distribution := make(map[string]int)

	rows, err := m.db.Query(ctx, `
		SELECT 
			CASE 
				WHEN token_balance < 200 THEN 'Exempt'
				WHEN token_balance < 500 THEN 'Low'
				WHEN token_balance < 1000 THEN 'Medium'
				WHEN token_balance < 2000 THEN 'High'
				ELSE 'Ultra'
			END as bracket,
			COUNT(*) as count
		FROM accounts
		GROUP BY bracket
		ORDER BY 
			CASE bracket
				WHEN 'Exempt' THEN 1
				WHEN 'Low' THEN 2
				WHEN 'Medium' THEN 3
				WHEN 'High' THEN 4
				WHEN 'Ultra' THEN 5
			END
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	for rows.Next() {
		var bracket string
		var count int
		if err := rows.Scan(&bracket, &count); err != nil {
			return nil, err
		}
		distribution[bracket] = count
	}

	return distribution, rows.Err()
}

// GetQueueEfficiency calculates queue management effectiveness
func (m *MetricsCollector) GetQueueEfficiency(ctx context.Context) (map[string]interface{}, error) {
	efficiency := make(map[string]interface{})

	// Average time in each queue
	var avgHotTime, avgWarmTime, avgColdTime float64

	err := m.db.QueryRow(ctx, `
		SELECT 
			AVG(EXTRACT(EPOCH FROM (NOW() - queue_entered_at))/3600) 
				FILTER (WHERE queue_level = 0) as hot,
			AVG(EXTRACT(EPOCH FROM (NOW() - queue_entered_at))/3600) 
				FILTER (WHERE queue_level = 1) as warm,
			AVG(EXTRACT(EPOCH FROM (NOW() - queue_entered_at))/3600) 
				FILTER (WHERE queue_level = 2) as cold
		FROM posts 
		WHERE deleted_at IS NULL AND queue_level < 3
	`).Scan(&avgHotTime, &avgWarmTime, &avgColdTime)

	if err != nil {
		return nil, err
	}

	efficiency["avg_hot_queue_hours"] = avgHotTime
	efficiency["avg_warm_queue_hours"] = avgWarmTime
	efficiency["avg_cold_queue_hours"] = avgColdTime

	// Promotion/demotion rates (last 24 hours)
	var promotions, demotions int
	dayAgo := time.Now().AddDate(0, 0, -1)

	err = m.db.QueryRow(ctx, `
		SELECT 
			COUNT(*) FILTER (WHERE last_queue_promotion_at > $1) as promotions,
			COUNT(*) FILTER (WHERE last_queue_demotion_at > $1) as demotions
		FROM posts WHERE deleted_at IS NULL
	`, dayAgo).Scan(&promotions, &demotions)

	if err != nil {
		return nil, err
	}

	efficiency["promotions_last_24h"] = promotions
	efficiency["demotions_last_24h"] = demotions

	return efficiency, nil
}

// ExportPrometheusMetrics exports metrics in Prometheus format
func (m *MetricsCollector) ExportPrometheusMetrics(ctx context.Context) (string, error) {
	metrics, err := m.CollectMetrics(ctx)
	if err != nil {
		return "", err
	}

	output := ""

	// Token supply metrics
	output += "# HELP kudos_tokens_in_circulation Total tokens in circulation\n"
	output += "# TYPE kudos_tokens_in_circulation gauge\n"
	output += formatMetric("kudos_tokens_in_circulation", metrics.TotalCirculation)

	output += "# HELP kudos_tokens_burned Total tokens burned\n"
	output += "# TYPE kudos_tokens_burned counter\n"
	output += formatMetric("kudos_tokens_burned", metrics.TotalBurned)

	output += "# HELP kudos_government_pool Government pool balance\n"
	output += "# TYPE kudos_government_pool gauge\n"
	output += formatMetric("kudos_government_pool", metrics.TotalGovernmentPool)

	// Account metrics
	output += "# HELP kudos_total_accounts Total number of accounts\n"
	output += "# TYPE kudos_total_accounts gauge\n"
	output += formatMetric("kudos_total_accounts", float64(metrics.TotalAccounts))

	output += "# HELP kudos_active_accounts_today Active accounts today\n"
	output += "# TYPE kudos_active_accounts_today gauge\n"
	output += formatMetric("kudos_active_accounts_today", float64(metrics.ActiveAccountsToday))

	// Queue distribution
	output += "# HELP kudos_posts_by_queue Posts in each queue level\n"
	output += "# TYPE kudos_posts_by_queue gauge\n"
	output += formatMetricWithLabel("kudos_posts_by_queue", float64(metrics.HotQueuePosts), "queue", "hot")
	output += formatMetricWithLabel("kudos_posts_by_queue", float64(metrics.WarmQueuePosts), "queue", "warm")
	output += formatMetricWithLabel("kudos_posts_by_queue", float64(metrics.ColdQueuePosts), "queue", "cold")
	output += formatMetricWithLabel("kudos_posts_by_queue", float64(metrics.FrozenQueuePosts), "queue", "frozen")

	// Recent activity
	output += "# HELP kudos_tax_collected_last_week Tokens collected as tax last week\n"
	output += "# TYPE kudos_tax_collected_last_week gauge\n"
	output += formatMetric("kudos_tax_collected_last_week", metrics.TaxCollectedLastWeek)

	output += "# HELP kudos_stipend_paid_last_week Tokens paid as stipend last week\n"
	output += "# TYPE kudos_stipend_paid_last_week gauge\n"
	output += formatMetric("kudos_stipend_paid_last_week", metrics.StipendPaidLastWeek)

	output += "# HELP kudos_tokens_decayed_last_week Tokens decayed last week\n"
	output += "# TYPE kudos_tokens_decayed_last_week gauge\n"
	output += formatMetric("kudos_tokens_decayed_last_week", metrics.TokensDecayedLastWeek)

	return output, nil
}

func formatMetric(name string, value float64) string {
	return fmt.Sprintf("%s %.2f\n", name, value)
}

func formatMetricWithLabel(name string, value float64, labelName, labelValue string) string {
	return fmt.Sprintf("%s{%s=\"%s\"} %.2f\n", name, labelName, labelValue, value)
}
