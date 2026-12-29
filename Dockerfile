# Base image: Linux + Node.js already installed
FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /usr/src/app

# Install dependencies first (Docker caches this step)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Copy the rest of the code
COPY . .

# Run as the safer non-root user
USER node

# Documents the port (the real opening is done by -p or Railway)
EXPOSE 5000

CMD ["node", "server.js"]
