// run-week runs the weekly jobs once, now: tax, stipends, then feed ranking.
// For local simulations; the jobs service does this on a schedule.
package main

import (
	"context"
	"errors"
	"fmt"
	"log"

	"kudos/go-core/internal/config"
	"kudos/go-core/internal/db"
	"kudos/go-core/internal/jobs"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatal(err)
	}
	database, err := db.Connect(cfg.DatabaseURL)
	if err != nil {
		log.Fatal(err)
	}
	defer database.Close()
	ctx := context.Background()

	tax, err := jobs.NewTaxService(database.Pool, cfg).RunTaxCollection(ctx)
	if err != nil || len(tax.Errors) > 0 {
		log.Fatalf("tax: %v %v", err, tax.Errors)
	}
	stipend, err := jobs.NewStipendService(database.Pool, cfg).RunStipendDistribution(ctx)
	if (err != nil && !errors.Is(err, jobs.ErrPoolTooSmall)) || len(stipend.Errors) > 0 {
		log.Fatalf("stipends: %v %v", err, stipend.Errors)
	}
	// Last, because agents/run.py --live reads last_queue_update_at as "this week is finished"
	ranking, err := jobs.NewQueueService(database.Pool, cfg).UpdateQueues(ctx)
	if err != nil || len(ranking.Errors) > 0 {
		log.Fatalf("feed ranking: %v %v", err, ranking.Errors)
	}
	fmt.Printf("%s: taxed %.2f, paid %.2f to %d accounts\n", cfg.Economy.Name, tax.TotalCollected, stipend.TotalDistributed, stipend.AccountsPaid)
}
