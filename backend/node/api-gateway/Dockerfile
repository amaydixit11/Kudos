# Dockerfile for api-gateway

# ---- Base ----
FROM node:18-alpine AS base
WORKDIR /app
COPY package*.json ./

# ---- Dependencies ----
FROM base AS dependencies
RUN npm install --production

# ---- Build ----
FROM base AS build
RUN npm install --include=dev
COPY . .
# Build TypeScript
RUN npm run build

# ---- Final ----
FROM node:18-alpine AS final
ENV NODE_ENV=production
WORKDIR /app

# Copy production dependencies
COPY --from=dependencies /app/node_modules ./node_modules
# Copy built code
COPY --from=build /app/dist ./dist
# Copy proto files needed at runtime
COPY --from=build /app/proto ./proto

# Expose port
EXPOSE 8080

# Run the service
CMD ["node", "dist/server.js"]