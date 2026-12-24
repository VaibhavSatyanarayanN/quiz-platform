# syntax=docker/dockerfile:1

FROM node:24-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci --no-audit --no-fund

COPY . .

ARG VITE_API_BASE_URL=/api
ARG VITE_WS_URL=
ARG VITE_CUSTOM_PLAN_EMAIL=sales@inquizia.ai
ARG VITE_SUPPORT_EMAIL=support@inquizia.ai

ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_WS_URL=$VITE_WS_URL
ENV VITE_CUSTOM_PLAN_EMAIL=$VITE_CUSTOM_PLAN_EMAIL
ENV VITE_SUPPORT_EMAIL=$VITE_SUPPORT_EMAIL

RUN npm run build

FROM nginx:1.27-alpine AS runner
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1/index.html > /dev/null || exit 1

CMD ["nginx", "-g", "daemon off;"]
