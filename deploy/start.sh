# Starts every service. If one stops, the container stops too and the host restarts it.
export DIRECT_URL="${DIRECT_URL:-$DATABASE_URL}" SERVICE_TYPE=api
trap 'exit 1' TERM
run() { ("$@"; echo "$* stopped"; kill $$) & }

TOKEN_PORT=50051 run ./token-service
FEED_PORT=50052 run ./feed-service
(cd content && PORT=4001 node dist/server.js; echo "content stopped"; kill $$) &
(cd user && PORT=4002 node dist/server.js; echo "user stopped"; kill $$) &
(cd gateway && PORT="${PORT:-8080}" node dist/server.js; echo "gateway stopped"; kill $$) &
wait
