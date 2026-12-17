FROM node:26-slim
WORKDIR /apps
COPY storefront/package.json storefront/package-lock.json storefront/
RUN cd storefront && npm ci
COPY storefront storefront
COPY shared shared
# the pages are built now, and they read the products while building
ARG API_URL
ARG SITE_URL
ENV API_URL=$API_URL SITE_URL=$SITE_URL NEXT_TELEMETRY_DISABLED=1
RUN cd storefront && npm run build
ENV NODE_ENV=production
EXPOSE 3001
CMD ["sh", "-c", "cd storefront && npx next start -p 3001"]
