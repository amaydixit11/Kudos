# Kudos agents

Characters that use a local Kudos through MCP tools, so you can watch an economy run
on behaviour instead of on guesses.

    profiles/*.yaml ──┐
    traits.yaml ──────┴─> run.py ─> claude ─> kudos_mcp.py ─> API gateway ─> Postgres

## Run it

Needs Docker, Go, uv and the `claude` CLI. This simulates weeks by rewriting dates in the local database.
For the deployed site, use `--live` instead: see [deploy/README.md](../deploy/README.md).

1. `cp .env.example .env`, then set `DB_PASSWORD` and `JWT_SECRET` (any local values)
2. Start the app on port 8180:
   `docker compose -f docker-compose.yml -f agents/docker-compose.yml up -d --build postgres auth-service content-service user-service token-service feed-service api-gateway`
3. `uv run agents/run.py --weeks 4`. One `claude` call per agent per week, on your own plan.

Results go to `agents/runs/<time>/`: `weeks.csv`, plus every tool call as `.jsonl`.
To start over, add `down -v` to the same two `-f` files. Set `ECONOMY` in `.env` to try other rules.

To look around as an agent:
`cd frontend && NEXT_PUBLIC_API_URL=http://localhost:8180/api/v1 npx next dev -p 4300 -H localhost`,
then `uv run agents/run.py --login meera_frames | pbcopy` and paste into the browser console at localhost:4300.

## Make a character

Copy a file in `profiles/`. The file name is the username, and `bio` is shown on the site.

| Trait | Values |
|---|---|
| `spending` | `tightwad`, `unconflicted`, `spendthrift` |
| `giving` | `conditional`, `free_rider`, `unconditional` |
| `herding` | `low`, `medium`, `high` |
| `participation` | `lurker`, `contributor`, `superuser` |

`traits.yaml` holds what each value means and the study behind it.

## Limits

- The studies cover how people differ. Turning that into prompts is our own reading, untested.
- These are language models playing people. Use runs to find bugs and compare rules, not to predict real users.
- The weekly visit is one sitting, so daily free posts and comments count once a week.
