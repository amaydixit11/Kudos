# The whole watch-only backend in one container, for hosts whose free plan has no private network.
# Leaves out auth-service (nobody can log in) and jobs-service (agents/run.py --live runs the jobs).
# Build from the repository root: docker build -f deploy/Dockerfile .
FROM golang:1.24-alpine AS go
WORKDIR /app
COPY backend/go/go-core/go.mod backend/go/go-core/go.sum ./
RUN go mod download
COPY backend/go/go-core .
RUN CGO_ENABLED=0 go build -ldflags="-s -w" -o /out/ ./cmd/token-service ./cmd/feed-service

FROM node:18-alpine AS gateway
WORKDIR /app
COPY backend/node/api-gateway .
RUN npm ci --include=dev && npm run build && npm prune --omit=dev

FROM node:18-alpine AS content
WORKDIR /app
COPY backend/node/content-service .
RUN npm ci --include=dev && npx prisma generate && npm run build && npm prune --omit=dev

FROM node:18-alpine AS user
WORKDIR /app
COPY backend/node/user-service .
RUN npm ci --include=dev && npx prisma generate && npm run build && npm prune --omit=dev

FROM node:18-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=go /out/ ./
COPY --from=gateway /app/dist gateway/dist
COPY --from=gateway /app/proto gateway/proto
COPY --from=gateway /app/node_modules gateway/node_modules
COPY --from=content /app/dist content/dist
COPY --from=content /app/node_modules content/node_modules
COPY --from=user /app/dist user/dist
COPY --from=user /app/node_modules user/node_modules
COPY deploy/start.sh .
RUN mkdir -p gateway/logs && chown node gateway/logs
USER node
CMD ["sh", "start.sh"]
