FROM node:20-slim
WORKDIR /app

# Prisma needs OpenSSL on this image
RUN apt-get update -y && apt-get install -y openssl ca-certificates && rm -rf /var/lib/apt/lists/*

# Install dependencies (postinstall runs "prisma generate", so the schema must be copied first)
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci

# Build the app
COPY . .
RUN npm run build

ENV NODE_ENV=production
EXPOSE 3000
CMD ["node", "dist/main"]
