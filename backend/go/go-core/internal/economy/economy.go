// Package economy loads the token rules shared by the services and kudos_sim.py.
package economy

import (
	"bytes"
	"embed"
	"fmt"
	"math"

	"gopkg.in/yaml.v3"
)

//go:embed rules/*.yaml
var files embed.FS

// Rules is one economy. rules/closed.yaml explains each field.
type Rules struct {
	Name           string  `yaml:"name"`
	About          string  `yaml:"about"`
	StartingTokens float64 `yaml:"starting_tokens"`
	Like           Like    `yaml:"like"`
	Tax            Tax     `yaml:"tax"`
	Stipend        Stipend `yaml:"stipend"`
}

type Like struct {
	Creator float64 `yaml:"creator"`
	Pool    float64 `yaml:"pool"`
	Burn    float64 `yaml:"burn"`
}

type Tax struct {
	Mode     string    `yaml:"mode"`
	Brackets []Bracket `yaml:"brackets"`
}

type Bracket struct {
	Name  string  `yaml:"name"`
	Above float64 `yaml:"above"`
	Rate  float64 `yaml:"rate"`
}

type Stipend struct {
	PoolShare       float64  `yaml:"pool_share"`
	MinPool         float64  `yaml:"min_pool"`
	MinBase         float64  `yaml:"min_base"`
	EngagementBonus float64  `yaml:"engagement_bonus"`
	NewUserBonus    float64  `yaml:"new_user_bonus"`
	NewUserWeeks    int      `yaml:"new_user_weeks"`
	BonusCap        *float64 `yaml:"bonus_cap"` // nil = bonuses may overdraw the pool
}

// Load reads rules/<name>.yaml, which is compiled into the binary.
func Load(name string) (*Rules, error) {
	data, err := files.ReadFile("rules/" + name + ".yaml")
	if err != nil {
		return nil, fmt.Errorf("unknown economy %q: %w", name, err)
	}
	rules, err := parse(data)
	if err != nil {
		return nil, fmt.Errorf("economy %q: %w", name, err)
	}
	return rules, nil
}

func parse(data []byte) (*Rules, error) {
	var r Rules
	dec := yaml.NewDecoder(bytes.NewReader(data))
	dec.KnownFields(true) // a typo must not silently become a zero
	if err := dec.Decode(&r); err != nil {
		return nil, err
	}
	return &r, r.validate()
}

// validate mirrors check() in kudos_sim.py.
func (r *Rules) validate() error {
	share := func(v float64) bool { return v >= 0 && v <= 1 }

	if !share(r.Like.Creator) || !share(r.Like.Pool) || !share(r.Like.Burn) ||
		math.Abs(r.Like.Creator+r.Like.Pool+r.Like.Burn-1) > 1e-9 {
		return fmt.Errorf("like shares must add up to 1")
	}
	if r.Tax.Mode != "marginal" && r.Tax.Mode != "whole_balance" {
		return fmt.Errorf("tax mode must be marginal or whole_balance, got %q", r.Tax.Mode)
	}
	if len(r.Tax.Brackets) == 0 || r.Tax.Brackets[0].Above != 0 {
		return fmt.Errorf("tax brackets must start at 0")
	}
	for i, b := range r.Tax.Brackets {
		if i > 0 && b.Above <= r.Tax.Brackets[i-1].Above {
			return fmt.Errorf("tax brackets must go up")
		}
		if !share(b.Rate) {
			return fmt.Errorf("tax rates must be between 0 and 1")
		}
		if b.Name == "" || len(b.Name) > 20 {
			return fmt.Errorf("tax bracket names must be 1-20 characters") // tax_collections.tax_bracket
		}
	}
	if !share(r.Stipend.PoolShare) || (r.Stipend.BonusCap != nil && !share(*r.Stipend.BonusCap)) {
		return fmt.Errorf("pool_share and bonus_cap must be between 0 and 1")
	}
	return nil
}
