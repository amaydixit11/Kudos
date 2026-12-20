# /// script
# dependencies = ["pyyaml"]
# ///
"""Compare Kudos token economies. Each file in rules/ is one economy; the Go services read the same files.

    uv run kudos_sim.py                  compare every economy
    uv run kudos_sim.py blog closed      compare some (names, or paths to .yaml files)

To try an idea: copy a file in rules/, change the numbers, run again.
User behaviour is ASSUMED (see run()) and the same for every economy, so comparisons are fair.
shortcut: ignores paid posts/comments, unlikes and quitting users; add them if tuning real rates.
"""
import itertools, random, statistics, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import yaml

HERE = Path(__file__).parent
KEYS = {"": {"name", "about", "starting_tokens", "like", "tax", "stipend"},
        "like": {"creator", "pool", "burn"}, "tax": {"mode", "brackets"},
        "stipend": {"pool_share", "min_pool", "min_base", "engagement_bonus", "new_user_bonus",
                    "new_user_weeks", "bonus_cap"}}
LIKES = {"light": 5, "medium": 15, "heavy": 30}   # likes an active user wants to give per week
GROWTH = (0, .02)                                 # new users per week
WEEKS, START, SEEDS = 104, 1000, 5
COLORS = "#257de0 #f47230 #00b894 #f2a600 #ee7fac #008a17 #6a4ce2 #ec4647".split()


def check(eco, where):
    """Fail on typos and bad numbers: a silently ignored key would fake a comparison."""
    for section, keys in KEYS.items():
        got = set(eco[section] if section else eco)
        if got != keys:
            sys.exit(f"{where}: {section or 'top level'} missing {sorted(keys - got)}, unknown {sorted(got - keys)}")
    for b in eco["tax"]["brackets"]:
        if set(b) != {"name", "above", "rate"}:
            sys.exit(f"{where}: each tax bracket needs name, above and rate, got {sorted(b)}")
    like, tax_, st = eco["like"], eco["tax"], eco["stipend"]
    above = [b["above"] for b in tax_["brackets"]]
    for ok, why in (
        (abs(sum(like.values()) - 1) < 1e-9 and min(like.values()) >= 0, "like shares must add up to 1"),
        (tax_["mode"] in ("marginal", "whole_balance"), "tax mode must be marginal or whole_balance"),
        (above[0] == 0 and above == sorted(set(above)), "tax brackets must start at 0 and go up"),
        (all(0 <= b["rate"] <= 1 for b in tax_["brackets"]), "tax rates must be between 0 and 1"),
        (0 <= st["pool_share"] <= 1 and (st["bonus_cap"] is None or 0 <= st["bonus_cap"] <= 1),
         "pool_share and bonus_cap must be between 0 and 1"),
    ):
        if not ok:
            sys.exit(f"{where}: {why}")
    return eco


def load(args):
    paths = [Path(a) if a.endswith(".yaml") else HERE / "rules" / f"{a}.yaml" for a in args]
    ecos = {p.stem: check(yaml.safe_load(p.read_text()), p) for p in paths or sorted((HERE / "rules").glob("*.yaml"))}
    if len(ecos) > len(COLORS):
        sys.exit(f"{len(ecos)} economies, the chart fits {len(COLORS)}: name the ones to compare")
    return ecos


def tax(bal, rules):
    b = rules["brackets"]
    if rules["mode"] == "marginal":
        tops = [x["above"] for x in b[1:]] + [float("inf")]
        return sum((min(bal, hi) - x["above"]) * x["rate"] for x, hi in zip(b, tops) if bal > x["above"])
    return bal * next(x["rate"] for x in reversed(b) if bal >= x["above"])


def stipends(pool, earned, age, st):
    """Amount per user, or None when the pool is too low to pay anyone."""
    if pool < st["min_pool"]:
        return None
    bonus = [st["engagement_bonus"] * (e > 0) + st["new_user_bonus"] * (a <= st["new_user_weeks"])
             for e, a in zip(earned, age)]
    budget, scale, left = pool * st["pool_share"], 1, pool * st["pool_share"]
    if st["bonus_cap"] is not None:
        scale = min(1, budget * st["bonus_cap"] / max(sum(bonus), 1e-9))
        left = budget - scale * sum(bonus)
    base = max(st["min_base"], left / len(age))
    return [base + scale * b for b in bonus]


def run(rule, eco, level, growth, seed):
    rng, like, start = random.Random(seed), eco["like"], eco["starting_tokens"]
    bal, age, fame = [], [], []
    pool = lost = 0.0

    def join(k):
        for _ in range(k):
            bal.append(float(start)); age.append(0); fame.append(rng.lognormvariate(0, 1.5))
    join(START)
    rows = []
    for week in range(1, WEEKS + 1):
        n = len(bal)
        cum = list(itertools.accumulate(fame))
        earned, spent = [0.0] * n, 0.0
        for u in rng.sample(range(n), n):
            if rng.random() > .7:                        # ASSUMED: 70% show up each week
                continue
            for c in rng.choices(range(n), cum_weights=cum, k=LIKES[level]):
                if bal[u] < 1:
                    break
                if c == u:
                    continue
                amt = min(bal[u], max(1, min(10, bal[u] * .04)))  # ASSUMED: thriftier when poorer
                bal[u] -= amt; bal[c] += amt * like["creator"]; earned[c] += amt; spent += amt
                pool += amt * like["pool"]; lost += amt * like["burn"]
        for u in range(n):
            t = tax(bal[u], eco["tax"]); bal[u] -= t; pool += t
        pay = stipends(pool, earned, age, eco["stipend"])
        if pay:
            for u in range(n):
                bal[u] += pay[u]; age[u] += 1            # age only moves on payout, as in stipend.go
            pool -= sum(pay)
        assert abs(sum(bal) + pool + lost - start * n) < 1e-3 * n, "tokens leaked"
        top = sorted(bal, reverse=True)
        rows.append(dict(rule=rule, level=level, growth=growth, seed=seed, week=week, users=n,
            median=statistics.median(bal), mean=sum(bal) / n, broke=100 * sum(b < 1 for b in bal) / n,
            spend=spent / n, pool=pool, paid=int(bool(pay)), top1=100 * sum(top[:n // 100]) / max(sum(bal), 1e-9)))
        join(round(n * growth))
    return rows


def mean_by_week(rows, key, rule, level, growth):
    return [statistics.mean(r[key] for r in rows if (r["rule"], r["level"], r["growth"], r["week"])
                            == (rule, level, growth, w)) for w in range(1, WEEKS + 1)]


def half_out(broke):
    return next((w for w, v in enumerate(broke, 1) if v >= 50), None)


def chart(rows, ecos):
    """Share of users under 1 token; medium activity, no new users."""
    L, T, W, H = 60, 84 + 22 * ((len(ecos) + 2) // 3), 660, 300
    x, y = (lambda w: L + W * w / WEEKS), (lambda v: T + H * (1 - v / 100))
    esc = lambda s: str(s).replace("&", "&amp;").replace("<", "&lt;")
    txt = lambda X, Y, s, c="#666666", a="start", z=13, b=400: (
        f'<text x="{X:.0f}" y="{Y:.0f}" fill="{c}" font-size="{z}" font-weight="{b}" text-anchor="{a}">{esc(s)}</text>')
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 {T + H + 62}" font-family="system-ui,sans-serif">',
         f'<rect width="760" height="{T + H + 62}" fill="#ffffff"/>',
         txt(L, 30, "Which Kudos economies run out of tokens?", "#191919", z=19, b=600),
         txt(L, 52, f"Simulated: % of {START:,} users with under 1 token. Up to {LIKES['medium']} likes a week, no new signups.")]
    for v in (0, 25, 50, 75, 100):
        o += [f'<path d="M{L} {y(v):.0f}H{L + W}" stroke="#e6e6e6"/>', txt(L - 8, y(v) + 4, f"{v}%", a="end")]
    o += [txt(x(w), T + H + 22, f"week {w}", a="middle") for w in range(0, WEEKS + 1, WEEKS // 4)]
    for i, (rule, eco) in enumerate(ecos.items()):
        vals = mean_by_week(rows, "broke", rule, "medium", 0)
        pts = " ".join(f"{x(w):.1f},{y(v):.1f}" for w, v in enumerate([0] + vals))
        o.append(f'<polyline points="{pts}" fill="none" stroke="{COLORS[i]}" stroke-width="2" stroke-linejoin="round"/>')
        half, lx, ly = half_out(vals), L + 225 * (i % 3), 80 + 22 * (i // 3)
        o += [f'<path d="M{lx} {ly}h18" stroke="{COLORS[i]}" stroke-width="3"/>',
              txt(lx + 24, ly + 4, eco["name"] + (f" (week {half})" if half else " (never)"), "#191919")]
        if half:
            o.append(f'<circle cx="{x(half):.1f}" cy="{y(vals[half - 1]):.1f}" r="4" fill="{COLORS[i]}" stroke="#ffffff" stroke-width="2"/>')
    return "\n".join(o + [txt(L, T + H + 48, f"Dots and brackets: the week half the users are out. Mean of {SEEDS} runs.", z=12), "</svg>"])


def selfcheck():
    b = [dict(above=a, rate=r) for a, r in ((0, 0), (200, .05), (500, .1), (1000, .15), (2000, .2))]
    assert tax(1500, dict(mode="marginal", brackets=b)) == 140     # worked example in the blog post
    assert tax(500, dict(mode="whole_balance", brackets=b)) == 50 and tax(199, dict(mode="whole_balance", brackets=b)) == 0
    st = dict(pool_share=.8, min_pool=10, min_base=0, engagement_bonus=10, new_user_bonus=20, new_user_weeks=4, bonus_cap=.5)
    assert stipends(5, [0], [0], st) is None
    assert abs(sum(stipends(1000, [1] * 50, [0] * 50, st)) - 800) < 1e-6


if __name__ == "__main__":
    selfcheck()
    ecos = load(sys.argv[1:])
    jobs = [(k, e, *rest) for (k, e), *rest in itertools.product(ecos.items(), LIKES, GROWTH, range(SEEDS))]
    with ProcessPoolExecutor() as ex:
        rows = [r for rs in ex.map(run, *zip(*jobs)) for r in rs]
    (HERE / "broke_users.svg").write_text(chart(rows, ecos))
    for level, g in itertools.product(LIKES, GROWTH):
        print(f"\n{level} use ({LIKES[level]} likes a week), {g:.0%} weekly growth")
        print(f"  {'economy':24}{'half out':>10}{'out at end':>12}{'mid wallet':>12}{'spent/week':>12}{'top 1% own':>12}{'weeks paid':>12}")
        for rule, eco in ecos.items():
            v = {k: mean_by_week(rows, k, rule, level, g) for k in ("broke", "median", "spend", "top1", "paid")}
            half = half_out(v["broke"])
            print(f"  {eco['name'][:23]:24}{f'week {half}' if half else 'never':>10}{v['broke'][-1]:>11.0f}%{v['median'][-1]:>12.1f}"
                  f"{v['spend'][-1]:>12.1f}{v['top1'][-1]:>11.0f}%{sum(v['paid']):>12.0f}")
