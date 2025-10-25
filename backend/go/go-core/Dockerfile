# Dockerfile for Jobs Service
FROM golang:1.21-alpine AS builder

# Install build dependencies
RUN apk add --no-cache git make

# Set working directory
WORKDIR /app

# Copy go mod files
COPY go.mod go.sum ./
RUN go mod download

# Copy source code
COPY . .

# Build the jobs service binary
RUN CGO_ENABLED=0 GOOS=linux go build -a -installsuffix cgo \
    -o /jobs-service ./cmd/jobs-service/main.go

# Final stage
FROM alpine:latest

RUN apk --no-cache add ca-certificates tzdata

WORKDIR /root/

# Copy binary from builder
COPY --from=builder /jobs-service .

# Expose health check port
EXPOSE 4004

# Run the jobs service
CMD ["./jobs-service"]