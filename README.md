# Production-Grade Subscriber Usage & Automation Service

A robust, enterprise-ready backend, automated background cron service, interactive frontend dashboard, and OpenAPI Swagger documentation built to solve the technical assessment requirements efficiently, adhering to software engineering best practices (Clean Code, YAGNI, robust error handling, containerization readiness).

---

## Architecture & Project Structure

```text
subscriber-api/
├── src/
│   ├── index.ts          # Fastify API server, in-memory store, cron scheduler & Swagger
│   └── index.test.ts     # Unit tests (including Q4 bug fix validation)
├── public/
│   └── index.html        # Interactive Tailwind CSS Frontend Dashboard
├── sql/
│   └── queries.sql       # Q3 SQL DDL schema and 5 required queries
├── snapshots/            # Q2 CSV automated snapshots output directory
├── package.json          # Node.js dependencies & scripts
├── tsconfig.json         # TypeScript strict configuration
└── README.md             # Comprehensive technical documentation
```

---

## Q1: Subscriber Usage API & Frontend

### Design & Endpoints
- **Framework**: Fastify (high performance, low overhead) with `@fastify/swagger` and `@fastify/swagger-ui`.
- **Storage**: Thread-safe in-memory store initialized with reference test data.

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Interactive Frontend Dashboard (Tailwind CSS) |
| `GET` | `/docs` | Swagger UI Interactive API Documentation |
| `GET` | `/health` | Health check endpoint |
| `POST` | `/api/v1/usage` | Record new subscriber usage (`subscriberId`, `callMinutes`, `smsCount`, `dataUsageMB`) |
| `GET` | `/api/v1/usage` | Retrieve all usage records (supports query param `?subscriberId=SUB01`) |
| `POST` | `/api/v1/admin/snapshot` | Manually trigger CSV snapshot and retention cleanup |

### Frontend Access
- **URL**: [http://localhost:3000/](http://localhost:3000/)
- **Features**: Real-time usage recording form, live filtered records table, and manual CSV snapshot trigger button.

### Swagger Documentation Access
- **URL**: [http://localhost:3000/docs](http://localhost:3000/docs)
- **Features**: Interactive API explorer to test requests and inspect response schemas directly in the browser.

---

## Q2: Usage Snapshot Automation & Retention

- **Cron Schedule**: Runs 3 times a day at **08:00, 12:00, and 15:00 WIB** (`Asia/Jakarta` timezone).
- **Naming Convention**: `usage_snapshot_YYYY-MM-DD_HHmm_WIB.csv` (e.g., `usage_snapshot_2025-08-01_0800_WIB.csv`).
- **Retention / Cleanup**: Automatically scans the `snapshots/` directory and purges any CSV file whose last modified time is older than **30 days**.

---

## Q3: Subscriber & Usage SQL

The complete DDL and solutions for the 5 SQL tasks are stored in `sql/queries.sql`. Below is the summary:

1. **Insert Fajar**:
   ```sql
   INSERT INTO subscribers (id, name, plan, activation_date) VALUES ('SUB07', 'Fajar', 'Basic', '2024-01-24');
   ```
2. **Update Fajar to Premium**:
   ```sql
   UPDATE subscribers SET plan = 'Premium' WHERE name = 'Fajar';
   ```
3. **Total Data Usage for Premium Subscribers**:
   ```sql
   SELECT s.plan, SUM(u.data_usage_mb) AS total_data_usage_mb
   FROM subscribers s JOIN usage u ON s.id = u.subscriber_id
   WHERE s.plan = 'Premium' GROUP BY s.plan;
   ```
4. **Top 3 Subscribers by Total Data Usage**:
   ```sql
   SELECT s.id, s.name, s.plan, SUM(u.data_usage_mb) AS total_data_usage_mb
   FROM subscribers s JOIN usage u ON s.id = u.subscriber_id
   GROUP BY s.id, s.name, s.plan ORDER BY total_data_usage_mb DESC LIMIT 3;
   ```
5. **Subscribers with Average Call Minutes <= 30**:
   ```sql
   SELECT s.id, s.name, s.plan, avg_usage.avg_call_minutes
   FROM subscribers s
   JOIN (
       SELECT subscriber_id, AVG(call_minutes) AS avg_call_minutes
       FROM usage GROUP BY subscriber_id HAVING AVG(call_minutes) <= 30
   ) avg_usage ON s.id = avg_usage.subscriber_id;
   ```

---

## Q4: Troubleshoot & Explain

### Root Cause Analysis of Buggy Code
```javascript
function getTotalUsageMB(records) {
  return records.reduce((total, record) => {
    total += record.dataUsageMB;
  });
}
```
**Why it broke**:
1. **Missing Initial Value (`0`)**: `Array.prototype.reduce()` without an initial value uses `records[0]` as the accumulator and starts iterating from index 1. If `records` is empty, it throws a `TypeError`.
2. **Missing `return` Statement**: The reducer callback function mutates the local variable `total` inside the block `{ ... }` but **fails to return it**. Consequently, `reduce()` returns `undefined` on every iteration step, resulting in `undefined` overall.

### Corrected Implementation
```javascript
function getTotalUsageMBFixed(records) {
  return records.reduce((total, record) => total + record.dataUsageMB, 0);
}
```

### Prevention Strategy
- Enable strict TypeScript rules (`noImplicitReturns`, `strictNullChecks`).
- Use linters (ESLint with `@typescript-eslint/recommended` and rule `consistent-return`).
- Add comprehensive unit tests covering edge cases (empty arrays, negative numbers, single records).

---

## How to Run Locally

1. **Install Dependencies**:
   ```bash
   npm install
   ```
2. **Run Tests**:
   ```bash
   npm test
   ```
3. **Start Development Server**:
   ```bash
   npm run dev
   ```
4. **Access Applications**:
   - Frontend Dashboard: `http://localhost:3000/`
   - Swagger API Docs: `http://localhost:3000/docs`
   - API Health: `http://localhost:3000/health`
