# ShopCloud API: Node.js + Express
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production \
    PORT=5000

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src
# Uploaded and seeded product photos live here; mount a volume so they survive redeploys.
RUN mkdir -p uploads && chown -R node:node /app/uploads

USER node
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:5000/api/health || exit 1

CMD ["node", "src/server.js"]
