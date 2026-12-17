FROM node:26-slim
WORKDIR /app
COPY api/package.json api/package-lock.json ./
RUN npm ci
COPY api/ ./
RUN npx prisma generate --config prisma7.config.ts
ENV NODE_ENV=production
# the commit this image was built from, so the API can say which version it is
ARG GIT_SHA=dev
ENV GIT_SHA=$GIT_SHA
EXPOSE 3000
# apply any new migrations, then start the server
CMD ["sh", "-c", "npx prisma migrate deploy --config prisma7.config.ts && node src/server.js"]
