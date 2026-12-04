# SENSORGRID

## IoT Device Intelligence & Automation Platform

> **Connect. Observe. Automate.**

SensorGrid is a production-grade IoT platform where users connect physical devices, receive realtime sensor telemetry, visualize historical data, control devices remotely, create automation workflows, configure alerts, and monitor entire environments from one calm, data-first dashboard.

---

## Architecture

- **Next.js App Router** (`src/app/`) with TypeScript and Tailwind CSS 4.
- **Prisma** with SQLite (`prisma/schema.prisma`).
- **Server-Sent Events (SSE)** via `/api/realtime` for realtime streaming with an in-process engine tick.

---

## Local Development

```bash
pnpm install
pnpm run db:push
pnpm run seed
pnpm run dev
```

Open `http://localhost:3000`.
