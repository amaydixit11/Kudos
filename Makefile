# Kudos Platform - Development Makefile
-include .env
export

.PHONY: help setup db-up db-down db-reset services-up services-down logs test clean

help: ## Show this help message
	@echo 'Usage: make [target]'
	@echo ''
	@echo 'Available targets:'
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z_-]+:.*?## / {printf "  %-20s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

# ============================================================================
# SETUP
# ============================================================================

setup: ## Initial setup - install dependencies and generate code
	@echo "📦 Installing dependencies..."
	@cd backend/node/auth-service && npm install
	@cd backend/node/content-service && npm install
	@cd backend/node/user-service && npm install
	@cd backend/node/api-gateway && npm install
	@cd frontend && npm install
	@cd backend/go/go-core && go mod download
	@echo "✅ Dependencies installed"
	@echo ""
	@echo "🔨 Generating Prisma clients..."
	@cd backend/node/auth-service && npx prisma generate
	@cd backend/node/content-service && npx prisma generate
	@cd backend/node/user-service && npx prisma generate
	@echo "✅ Prisma clients generated"
	@echo ""
	@echo "🔨 Generating protobuf code..."
	@$(MAKE) proto-gen || echo "⚠️  Protobuf generation failed - you may need to install protoc"
	@echo ""
	@echo "✅ Setup complete!"

# ============================================================================
# DATABASE
# ============================================================================

db-up: ## Start PostgreSQL database
	@echo "🐘 Starting PostgreSQL..."
	@docker-compose up -d postgres
	@echo "⏳ Waiting for database..."
	@sleep 5
	@echo "✅ Database ready"

db-down: ## Stop PostgreSQL database
	@echo "🛑 Stopping PostgreSQL..."
	@docker-compose down postgres

db-reset: ## Reset database (WARNING: Deletes all data)
	@echo "⚠️  Resetting database..."
	@docker-compose down -v postgres
	@docker-compose up -d postgres
	@sleep 5
	@psql $(DATABASE_URL) -f schema.sql
	@echo "✅ Database reset complete"

db-migrate: ## Apply database migrations
	@echo "📝 Running migrations..."
	@psql $(DATABASE_URL) -f migrations/add_missing_indexes.sql
	@echo "✅ Migrations complete"

# ============================================================================
# SERVICES
# ============================================================================

services-up: ## Start all services
	@echo "🚀 Starting all services..."
	@docker-compose up -d
	@echo "✅ All services started"
	@echo ""
	@echo "Services available at:"
	@echo "  - API Gateway:      http://localhost:8080"
	@echo "  - Auth Service:     http://localhost:4000"
	@echo "  - Content Service:  http://localhost:4001"
	@echo "  - User Service:     http://localhost:4002"
	@echo "  - Jobs Service:     http://localhost:4004"
	@echo "  - Token Service:    grpc://localhost:50051"
	@echo "  - Feed Service:     grpc://localhost:50052"

services-down: ## Stop all services
	@echo "🛑 Stopping all services..."
	@docker-compose down
	@echo "✅ All services stopped"

services-restart: ## Restart all services
	@echo "🔄 Restarting services..."
	@docker-compose restart
	@echo "✅ Services restarted"

# ============================================================================
# DEVELOPMENT
# ============================================================================
dev: ## Run all backend services in development mode
	@echo "🚀 Starting all backend services in dev mode..."
	@$(MAKE) dev-auth &
	@$(MAKE) dev-content &
	@$(MAKE) dev-user &
	@$(MAKE) dev-gateway &
	@$(MAKE) dev-token &
	@$(MAKE) dev-feed &
	@$(MAKE) dev-jobs &
	@wait

dev-auth: ## Run auth service in dev mode
	@cd backend/node/auth-service && npm run dev

dev-content: ## Run content service in dev mode
	@cd backend/node/content-service && npm run dev

dev-user: ## Run user service in dev mode
	@cd backend/node/user-service && npm run dev

dev-gateway: ## Run API gateway in dev mode
	@cd backend/node/api-gateway && npm run dev

dev-token: ## Run token service in dev mode
	@cd backend/go/go-core && go run cmd/token-service/main.go

dev-feed: ## Run feed service in dev mode
	@cd backend/go/go-core && go run cmd/feed-service/main.go

dev-jobs: ## Run jobs service in dev mode
	@cd backend/go/go-core && go run cmd/jobs-service/main.go

dev-frontend: ## Run frontend in dev mode
	@cd frontend && npm run dev

# ============================================================================
# LOGS
# ============================================================================

logs: ## View logs from all services
	@docker-compose logs -f

logs-auth: ## View auth service logs
	@docker-compose logs -f auth-service

logs-content: ## View content service logs
	@docker-compose logs -f content-service

logs-user: ## View user service logs
	@docker-compose logs -f user-service

logs-gateway: ## View gateway logs
	@docker-compose logs -f api-gateway

logs-token: ## View token service logs
	@docker-compose logs -f token-service

logs-feed: ## View feed service logs
	@docker-compose logs -f feed-service

logs-jobs: ## View jobs service logs
	@docker-compose logs -f jobs-service

# ============================================================================
# TESTING
# ============================================================================

test: ## Run all tests
	@echo "🧪 Running tests..."
	@cd backend/node/auth-service && npm test || true
	@cd backend/node/content-service && npm test || true
	@cd backend/node/user-service && npm test || true
	@cd backend/go/go-core && go test ./... || true
	@echo "✅ Tests complete"

test-integration: ## Run integration tests
	@echo "🧪 Running integration tests..."
	@./scripts/integration-test.sh
	@echo "✅ Integration tests complete"

# ============================================================================
# HEALTH CHECKS
# ============================================================================

health: ## Check health of all services
	@echo "🏥 Checking service health..."
	@echo ""
	@echo "API Gateway:"
	@curl -s http://localhost:8080/health | (jq . 2>/dev/null || cat) || echo "❌ Not responding"
	@echo ""
	@echo "Auth Service:"
	@curl -s http://localhost:4000/health | (jq . 2>/dev/null || cat) || echo "❌ Not responding"
	@echo ""
	@echo "Content Service:"
	@curl -s http://localhost:4001/health | (jq . 2>/dev/null || cat) || echo "❌ Not responding"
	@echo ""
	@echo "User Service:"
	@curl -s http://localhost:4002/health | (jq . 2>/dev/null || cat) || echo "❌ Not responding"
	@echo ""
	@echo "Token Service:"
	@curl -s http://localhost:8085/health | (jq . 2>/dev/null || cat) || echo "❌ Not responding"
	@echo ""
	@echo "Feed Service:"
	@curl -s http://localhost:8086/health | (jq . 2>/dev/null || cat) || echo "❌ Not responding"
	@echo ""
	@echo "Jobs Service:"
	@curl -s http://localhost:4004/health | (jq . 2>/dev/null || cat) || echo "❌ Not responding"

# ============================================================================
# CLEANUP
# ============================================================================

clean: ## Clean generated files and dependencies
	@echo "🧹 Cleaning..."
	@rm -rf backend/node/*/node_modules
	@rm -rf backend/node/*/dist
	@rm -rf backend/go/go-core/bin
	@docker-compose down -v
	@echo "✅ Cleanup complete"

# ============================================================================
# PROTOBUF GENERATION (Go services)
# ============================================================================

proto-gen: ## Generate protobuf code for Go services
	@echo "🔨 Generating protobuf code..."
	@export PATH=$(PATH):$(shell go env GOPATH)/bin && \
	cd backend/go/go-core && \
	protoc --go_out=. --go-grpc_out=. pkg/grpc/token/token.proto && \
	protoc --go_out=. --go-grpc_out=. pkg/grpc/feed/feed.proto
	@echo "✅ Protobuf code generated"

prisma-generate:
	cd backend/node/user-service && npx prisma generate
	cd backend/node/auth-service && npx prisma generate
	cd backend/node/content-service && npx prisma generate


stop:
	@echo "🛑 Stopping all backend services..."
	pkill node || true
	pkill go || true
	taskkill.exe /IM node.exe /F >/dev/null 2>&1 || true
	taskkill.exe /IM go.exe /F >/dev/null 2>&1 || true
	@echo "✅ All services stopped"
