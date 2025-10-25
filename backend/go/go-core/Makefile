# Makefile for Jobs Service

.PHONY: help build run test docker-build docker-run clean

help: ## Show this help message
	@echo 'Usage: make [target]'
	@echo ''
	@echo 'Available targets:'
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z_-]+:.*?## / {printf "  %-15s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

build: ## Build the jobs service binary
	@echo "Building jobs service..."
	@go build -o bin/jobs-service cmd/jobs-service/main.go
	@echo "✅ Build complete: bin/jobs-service"

run: ## Run the jobs service locally
	@echo "Starting jobs service..."
	@go run cmd/jobs-service/main.go

test: ## Run tests
	@echo "Running tests..."
	@go test -v -race -coverprofile=coverage.out ./internal/jobs/...
	@go tool cover -html=coverage.out -o coverage.html
	@echo "✅ Tests complete. Coverage report: coverage.html"

lint: ## Run linter
	@echo "Running linter..."
	@golangci-lint run ./...

docker-build: ## Build Docker image
	@echo "Building Docker image..."
	@docker build -t kudos-jobs-service:latest -f Dockerfile .
	@echo "✅ Docker image built: kudos-jobs-service:latest"

docker-run: ## Run Docker container
	@echo "Starting Docker container..."
	@docker run -d \
		--name kudos-jobs-service \
		-p 4004:4004 \
		--env-file .env \
		kudos-jobs-service:latest
	@echo "✅ Container started: kudos-jobs-service"

docker-stop: ## Stop Docker container
	@docker stop kudos-jobs-service
	@docker rm kudos-jobs-service

docker-logs: ## View Docker logs
	@docker logs -f kudos-jobs-service

clean: ## Clean build artifacts
	@echo "Cleaning..."
	@rm -rf bin/
	@rm -f coverage.out coverage.html
	@echo "✅ Clean complete"

deps: ## Install dependencies
	@echo "Installing dependencies..."
	@go mod download
	@go mod tidy
	@echo "✅ Dependencies installed"

# Development helpers
dev: ## Run with hot reload (requires air)
	@air

format: ## Format code
	@echo "Formatting code..."
	@gofmt -s -w .
	@echo "✅ Code formatted"

# Testing individual jobs
test-decay: ## Test decay job
	@echo "Testing decay job..."
	@go test -v -run TestDecayService ./internal/jobs/

test-tax: ## Test tax job
	@echo "Testing tax job..."
	@go test -v -run TestTaxService ./internal/jobs/

test-stipend: ## Test stipend job
	@echo "Testing stipend job..."
	@go test -v -run TestStipendService ./internal/jobs/

test-queue: ## Test queue management
	@echo "Testing queue management..."
	@go test -v -run TestQueueService ./internal/jobs/