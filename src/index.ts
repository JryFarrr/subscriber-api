import fastify, { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import cron from 'node-cron';
import fs from 'fs';
import path from 'path';
import { stringify } from 'csv-stringify/sync';
import { format, subDays } from 'date-fns';
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';

// Types
interface UsageRecord {
  id: string;
  subscriberId: string;
  callMinutes: number;
  smsCount: number;
  dataUsageMB: number;
  timestamp: string;
}

interface CreateUsageDTO {
  subscriberId: string;
  callMinutes: number;
  smsCount: number;
  dataUsageMB: number;
}

// In-Memory Store
class UsageStore {
  private records: Map<string, UsageRecord> = new Map();

  constructor() {
    const initial: UsageRecord[] = [
      { id: 'rec-001', subscriberId: 'SUB01', callMinutes: 40, smsCount: 10, dataUsageMB: 1500, timestamp: '2025-08-01T08:00:00Z' },
      { id: 'rec-002', subscriberId: 'SUB01', callMinutes: 35, smsCount: 8, dataUsageMB: 1200, timestamp: '2025-08-01T12:00:00Z' },
      { id: 'rec-003', subscriberId: 'SUB02', callMinutes: 90, smsCount: 20, dataUsageMB: 6000, timestamp: '2025-08-01T08:00:00Z' },
      { id: 'rec-004', subscriberId: 'SUB02', callMinutes: 85, smsCount: 18, dataUsageMB: 5800, timestamp: '2025-08-01T12:00:00Z' },
      { id: 'rec-005', subscriberId: 'SUB03', callMinutes: 20, smsCount: 5, dataUsageMB: 500, timestamp: '2025-08-01T08:00:00Z' },
      { id: 'rec-006', subscriberId: 'SUB04', callMinutes: 150, smsCount: 30, dataUsageMB: 9000, timestamp: '2025-08-01T08:00:00Z' },
      { id: 'rec-007', subscriberId: 'SUB05', callMinutes: 70, smsCount: 15, dataUsageMB: 5000, timestamp: '2025-08-01T08:00:00Z' },
      { id: 'rec-008', subscriberId: 'SUB06', callMinutes: 25, smsCount: 6, dataUsageMB: 700, timestamp: '2025-08-01T08:00:00Z' },
    ];
    for (const r of initial) {
      this.records.set(r.id, r);
    }
  }

  public add(dto: CreateUsageDTO): UsageRecord {
    const id = `rec-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const record: UsageRecord = {
      id,
      subscriberId: dto.subscriberId,
      callMinutes: dto.callMinutes,
      smsCount: dto.smsCount,
      dataUsageMB: dto.dataUsageMB,
      timestamp: new Date().toISOString(),
    };
    this.records.set(id, record);
    return record;
  }

  public getAll(subscriberId?: string): UsageRecord[] {
    const all = Array.from(this.records.values());
    if (subscriberId) {
      return all.filter(r => r.subscriberId === subscriberId);
    }
    return all;
  }
}

const db = new UsageStore();
const SNAPSHOT_DIR = path.join(process.cwd(), 'snapshots');
if (!fs.existsSync(SNAPSHOT_DIR)) {
  fs.mkdirSync(SNAPSHOT_DIR, { recursive: true });
}

function takeSnapshot() {
  try {
    const now = new Date();
    const wibOffset = 7 * 60;
    const localMs = now.getTime() + (now.getTimezoneOffset() * 60000) + (wibOffset * 60000);
    const wibDate = new Date(localMs);
    const filenameDate = format(wibDate, 'yyyy-MM-dd_HHmm');
    const filename = `usage_snapshot_${filenameDate}_WIB.csv`;
    const filepath = path.join(SNAPSHOT_DIR, filename);

    const records = db.getAll();
    const csvData = stringify(records, {
      header: true,
      columns: ['id', 'subscriberId', 'callMinutes', 'smsCount', 'dataUsageMB', 'timestamp']
    });

    fs.writeFileSync(filepath, csvData, 'utf8');
    console.log(`[SNAPSHOT SUCCESS] Saved snapshot: ${filename}`);
  } catch (err) {
    console.error('[SNAPSHOT ERROR]', err);
  }
}

function cleanupOldSnapshots() {
  try {
    if (!fs.existsSync(SNAPSHOT_DIR)) return;
    const files = fs.readdirSync(SNAPSHOT_DIR);
    const cutoffDate = subDays(new Date(), 30);
    for (const file of files) {
      if (!file.endsWith('.csv')) continue;
      const filepath = path.join(SNAPSHOT_DIR, file);
      const stats = fs.statSync(filepath);
      if (stats.mtime < cutoffDate) {
        fs.unlinkSync(filepath);
      }
    }
  } catch (err) {
    console.error('[CLEANUP ERROR]', err);
  }
}

cron.schedule('0 8,12,15 * * *', () => {
  takeSnapshot();
  cleanupOldSnapshots();
}, { timezone: 'Asia/Jakarta' });

const server: FastifyInstance = fastify({ logger: true });

// Register Swagger OpenAPI
server.register(fastifySwagger, {
  openapi: {
    info: {
      title: 'Subscriber Usage API',
      description: 'API documentation for subscriber usage records and automated snapshots',
      version: '1.0.0'
    },
    servers: [{ url: 'http://localhost:3000' }]
  }
});

server.register(fastifySwaggerUi, {
  routePrefix: '/docs',
  uiConfig: {
    docExpansion: 'list',
    deepLinking: false
  }
});

// Serve static HTML frontend
server.get('/', async (request, reply) => {
  const htmlPath = path.join(process.cwd(), 'public', 'index.html');
  if (fs.existsSync(htmlPath)) {
    const html = fs.readFileSync(htmlPath, 'utf8');
    return reply.type('text/html').send(html);
  }
  return { message: 'Subscriber API running. Access /docs for Swagger UI.' };
});

// Health
server.get('/health', async () => {
  return { status: 'healthy', timestamp: new Date().toISOString(), timezone: 'Asia/Jakarta' };
});

// POST /api/v1/usage
server.post('/api/v1/usage', {
  schema: {
    description: 'Record subscriber usage',
    tags: ['Usage'],
    body: {
      type: 'object',
      required: ['subscriberId', 'callMinutes', 'smsCount', 'dataUsageMB'],
      properties: {
        subscriberId: { type: 'string' },
        callMinutes: { type: 'integer', minimum: 0 },
        smsCount: { type: 'integer', minimum: 0 },
        dataUsageMB: { type: 'integer', minimum: 0 }
      }
    }
  }
}, async (request: FastifyRequest<{ Body: CreateUsageDTO }>, reply: FastifyReply) => {
  const { subscriberId, callMinutes, smsCount, dataUsageMB } = request.body || {};

  if (!subscriberId || callMinutes === undefined || smsCount === undefined || dataUsageMB === undefined) {
    return reply.status(400).send({ error: 'Bad Request', message: 'Missing required fields' });
  }
  if (callMinutes < 0 || smsCount < 0 || dataUsageMB < 0) {
    return reply.status(400).send({ error: 'Bad Request', message: 'Metrics cannot be negative' });
  }

  const record = db.add({ subscriberId, callMinutes, smsCount, dataUsageMB });
  return reply.status(201).send({
    success: true,
    message: 'Subscriber usage recorded successfully',
    data: record
  });
});

// GET /api/v1/usage
server.get('/api/v1/usage', async (request: FastifyRequest<{ Querystring: { subscriberId?: string } }>, reply: FastifyReply) => {
  const { subscriberId } = request.query;
  const records = db.getAll(subscriberId);
  return { success: true, count: records.length, data: records };
});

// Admin snapshot
server.post('/api/v1/admin/snapshot', async () => {
  takeSnapshot();
  cleanupOldSnapshots();
  return { success: true, message: 'Snapshot triggered manually and old files cleaned up.' };
});

const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;
const HOST = process.env.HOST || '0.0.0.0';

const start = async () => {
  try {
    await server.listen({ port: PORT, host: HOST });
    console.log(`Server running at http://localhost:${PORT}`);
    console.log(`Swagger UI available at http://localhost:${PORT}/docs`);
    console.log(`Frontend Dashboard available at http://localhost:${PORT}/`);
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
};

start();
