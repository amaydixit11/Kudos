# ---- Base ----
FROM node:18-alpine AS base
WORKDIR /app
COPY package*.json ./
COPY prisma ./prisma

# ---- Dependencies ----
FROM base AS dependencies
RUN npm install --production
RUN npx prisma generate

# ---- Build ----
FROM base AS build
RUN npm install --include=dev
COPY . .
RUN npx prisma generate
RUN npm run build

# ---- Final ----
FROM node:18-alpine AS final
ENV NODE_ENV=production
WORKDIR /app

# Copy package files
COPY package*.json ./
COPY prisma ./prisma

# Copy production dependencies
COPY --from=dependencies /app/node_modules ./node_modules

# Copy generated Prisma client
COPY --from=build /app/src/generated ./src/generated

# Copy built code
COPY --from=build /app/dist ./dist

# Expose port
EXPOSE 4002

# Run the service
CMD ["node", "dist/server.js"]