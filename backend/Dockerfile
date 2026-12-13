# ---- Stage 1: build TypeScript ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci
RUN npx prisma generate
COPY tsconfig*.json ./
COPY src ./src
RUN npm run build
RUN npx tsc --project tsconfig.seed.json

# ---- Stage 2: lean runtime image ----
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
COPY prisma ./prisma
# prisma stays in dependencies so `prisma migrate deploy` can run on boot.
RUN npm ci --omit=dev && npx prisma generate
COPY --from=build /app/dist ./dist
EXPOSE 4000
# Apply pending migrations, optionally seed staging demo data, then start the API.
CMD ["sh", "-c", "npx prisma migrate deploy && if [ \"$SEED_DEMO_EVENTS\" = \"true\" ]; then node dist/prisma/seed.js; fi && node dist/server.js"]
