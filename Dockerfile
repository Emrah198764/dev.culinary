# Stage 1: Dependencies
FROM node:20-alpine AS deps
# Canvas ve native modüller için gerekli paketler
RUN apk add --no-cache \
    libc6-compat \
    python3 \
    make \
    g++ \
    cairo-dev \
    jpeg-dev \
    pango-dev \
    giflib-dev \
    pixman-dev
WORKDIR /app

# Copy package files (including .npmrc for legacy-peer-deps)
COPY package.json package-lock.json* .npmrc* ./
RUN npm ci

# Fix next-auth CSS file (multi-line string causes SWC parse error with Next.js 14)
RUN node -e "\
const fs = require('fs');\
const path = './node_modules/next-auth/css/index.js';\
let content = fs.readFileSync(path, 'utf8');\
content = content.replace(/\n\s+/g, ' ');\
fs.writeFileSync(path, content);\
console.log('next-auth CSS fix applied');\
"

# Stage 2: Builder
FROM node:20-alpine AS builder
# Canvas runtime dependencies (build için de gerekli)
RUN apk add --no-cache \
    cairo \
    jpeg \
    pango \
    giflib \
    pixman
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Set environment variables for build
ENV NEXT_TELEMETRY_DISABLED 1

# Build-time arguments for NEXT_PUBLIC_* variables
# These are embedded into the bundle during build
ARG NEXT_PUBLIC_GOOGLE_API_KEY
ARG NEXT_PUBLIC_ERP_BASE_URL
ARG NEXT_PUBLIC_FRONTEND_URL
ARG NEXT_PUBLIC_APP_URL

ENV NEXT_PUBLIC_GOOGLE_API_KEY=$NEXT_PUBLIC_GOOGLE_API_KEY
ENV NEXT_PUBLIC_ERP_BASE_URL=$NEXT_PUBLIC_ERP_BASE_URL
ENV NEXT_PUBLIC_FRONTEND_URL=$NEXT_PUBLIC_FRONTEND_URL
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL

# Build the application
RUN npm run build

# Stage 3: Runner
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV production
ENV NEXT_TELEMETRY_DISABLED 1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Copy necessary files from builder
COPY --from=builder /app/public ./public

# Copy standalone output
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

ENV PORT 3000
ENV HOSTNAME "0.0.0.0"

CMD ["node", "server.js"]
