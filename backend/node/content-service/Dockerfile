# Dockerfile for content-service

# ---- Base ----
FROM node:18-alpine AS base
WORKDIR /app
COPY package*.json ./

# ---- Dependencies ----
FROM base AS dependencies
RUN npm install --production
# Install prisma client separately if needed for runtime
RUN npm install @prisma/client

# ---- Build ----
FROM base AS build
RUN npm install --include=dev
COPY . .
# Generate Prisma client
RUN npx prisma generate
# Build TypeScript
RUN npm run build

# ---- Final ----
FROM node:18-alpine AS final
ENV NODE_ENV=production
WORKDIR /app

# Copy production dependencies
COPY --from=dependencies /app/node_modules ./node_modules
# Copy Prisma client and schema
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/prisma ./prisma
# Copy built code
COPY --from=build /app/dist ./dist

# Expose port
EXPOSE 4001

# Run the service
CMD ["node", "dist/server.js"]