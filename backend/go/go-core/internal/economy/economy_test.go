package economy

import (
	"reflect"
	"strings"
	"testing"

	"gopkg.in/yaml.v3"
)

// Every file must load and set every field: a missing one would silently be zero.
func TestAllRulesAreValidAndComplete(t *testing.T) {
	entries, err := files.ReadDir("rules")
	if err != nil {
		t.Fatal(err)
	}
	for _, e := range entries {
		rules, err := Load(strings.TrimSuffix(e.Name(), ".yaml"))
		if err != nil {
			t.Error(err)
			continue
		}
		data, _ := files.ReadFile("rules/" + e.Name())
		full, _ := yaml.Marshal(rules)
		var got, want any
		if err := yaml.Unmarshal(data, &got); err != nil {
			t.Fatal(err)
		}
		if err := yaml.Unmarshal(full, &want); err != nil {
			t.Fatal(err)
		}
		if !reflect.DeepEqual(keys(got), keys(want)) {
			t.Errorf("%s: fields are %v, want %v", e.Name(), keys(got), keys(want))
		}
	}
}

// keys keeps the shape of a YAML document and drops its values.
func keys(v any) any {
	switch v := v.(type) {
	case map[string]any:
		out := map[string]any{}
		for k, x := range v {
			out[k] = keys(x)
		}
		return out
	case []any:
		out := make([]any, len(v))
		for i, x := range v {
			out[i] = keys(x)
		}
		return out
	}
	return nil
}

func TestBadRulesAreRejected(t *testing.T) {
	data, err := files.ReadFile("rules/closed.yaml")
	if err != nil {
		t.Fatal(err)
	}
	for old, bad := range map[string]string{
		"pool: 0.4":         "pool: 0.5",
		"mode: marginal":    "mode: margnal",
		"engagement_bonus:": "engagment_bonus:",
		"above: 500":        "above: 100",
		"rate: 0.20":        "rate: 20",
		"bonus_cap: 0.5":    "bonus_cap: 5",
	} {
		if !strings.Contains(string(data), old) {
			t.Fatalf("closed.yaml no longer contains %q", old)
		}
		if _, err := parse([]byte(strings.Replace(string(data), old, bad, 1))); err == nil {
			t.Errorf("accepted %q", bad)
		}
	}
	if _, err := Load("nope"); err == nil {
		t.Error("loaded an economy that does not exist")
	}
}
