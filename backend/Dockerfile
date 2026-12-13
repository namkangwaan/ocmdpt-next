# ── Stage 1: Builder ─────────────────────────────────────────────────
FROM golang:1.25-alpine AS builder

WORKDIR /build
RUN apk add --no-cache git ca-certificates
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o /ocmdpt-api .
RUN CGO_ENABLED=0 GOOS=linux go build -o /seed-test-orders ./cmd/seed_test_orders

# ── Stage 2: Final ───────────────────────────────────────────────────
FROM debian:bookworm-slim

# Install Python, Pip, wget (for healthcheck) and dependencies for AI models
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-pip \
    python3-venv \
    ca-certificates \
    tzdata \
    wget \
    && rm -rf /var/lib/apt/lists/*

# Setup Virtual Env and Install Magika (AI-powered file identification)
RUN python3 -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir magika

WORKDIR /app

# Set timezone
RUN ln -sf /usr/share/zoneinfo/Asia/Bangkok /etc/localtime && \
    echo "Asia/Bangkok" > /etc/timezone

# Security: Non-root user
RUN addgroup --system ocmd && adduser --system --ingroup ocmd ocmd
RUN mkdir -p /app/uploads && chown -R ocmd:ocmd /app/uploads
USER ocmd

COPY --from=builder /ocmdpt-api /app/ocmdpt-api
COPY --from=builder /seed-test-orders /app/seed-test-orders

EXPOSE 8090
ENTRYPOINT ["/app/ocmdpt-api"]
