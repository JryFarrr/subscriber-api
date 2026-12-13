"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const fastify_1 = __importDefault(require("fastify"));
const node_cron_1 = __importDefault(require("node-cron"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const sync_1 = require("csv-stringify/sync");
const date_fns_1 = require("date-fns");
const swagger_1 = __importDefault(require("@fastify/swagger"));
const swagger_ui_1 = __importDefault(require("@fastify/swagger-ui"));
// In-Memory Store
class UsageStore {
    records = new Map();
    constructor() {
        const initial = [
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
    add(dto) {
        const id = `rec-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const record = {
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
    getAll(subscriberId) {
        const all = Array.from(this.records.values());
        if (subscriberId) {
            return all.filter(r => r.subscriberId === subscriberId);
        }
        return all;
    }
}
const db = new UsageStore();
const SNAPSHOT_DIR = path_1.default.join(process.cwd(), 'snapshots');
if (!fs_1.default.existsSync(SNAPSHOT_DIR)) {
    fs_1.default.mkdirSync(SNAPSHOT_DIR, { recursive: true });
}
function takeSnapshot() {
    try {
        const now = new Date();
        const wibOffset = 7 * 60;
        const localMs = now.getTime() + (now.getTimezoneOffset() * 60000) + (wibOffset * 60000);
        const wibDate = new Date(localMs);
        const filenameDate = (0, date_fns_1.format)(wibDate, 'yyyy-MM-dd_HHmm');
        const filename = `usage_snapshot_${filenameDate}_WIB.csv`;
        const filepath = path_1.default.join(SNAPSHOT_DIR, filename);
        const records = db.getAll();
        const csvData = (0, sync_1.stringify)(records, {
            header: true,
            columns: ['id', 'subscriberId', 'callMinutes', 'smsCount', 'dataUsageMB', 'timestamp']
        });
        fs_1.default.writeFileSync(filepath, csvData, 'utf8');
        console.log(`[SNAPSHOT SUCCESS] Saved snapshot: ${filename}`);
    }
    catch (err) {
        console.error('[SNAPSHOT ERROR]', err);
    }
}
function cleanupOldSnapshots() {
    try {
        if (!fs_1.default.existsSync(SNAPSHOT_DIR))
            return;
        const files = fs_1.default.readdirSync(SNAPSHOT_DIR);
        const cutoffDate = (0, date_fns_1.subDays)(new Date(), 30);
        for (const file of files) {
            if (!file.endsWith('.csv'))
                continue;
            const filepath = path_1.default.join(SNAPSHOT_DIR, file);
            const stats = fs_1.default.statSync(filepath);
            if (stats.mtime < cutoffDate) {
                fs_1.default.unlinkSync(filepath);
            }
        }
    }
    catch (err) {
        console.error('[CLEANUP ERROR]', err);
    }
}
node_cron_1.default.schedule('0 8,12,15 * * *', () => {
    takeSnapshot();
    cleanupOldSnapshots();
}, { timezone: 'Asia/Jakarta' });
const server = (0, fastify_1.default)({ logger: true });
// Register Swagger OpenAPI
server.register(swagger_1.default, {
    openapi: {
        info: {
            title: 'Subscriber Usage API',
            description: 'API documentation for subscriber usage records and automated snapshots',
            version: '1.0.0'
        },
        servers: [{ url: 'http://localhost:3000' }]
    }
});
server.register(swagger_ui_1.default, {
    routePrefix: '/docs',
    uiConfig: {
        docExpansion: 'list',
        deepLinking: false
    }
});
// Serve static HTML frontend
server.get('/', async (request, reply) => {
    const htmlPath = path_1.default.join(process.cwd(), 'public', 'index.html');
    if (fs_1.default.existsSync(htmlPath)) {
        const html = fs_1.default.readFileSync(htmlPath, 'utf8');
        return reply.type('text/html').send(html);
    }
    return { message: 'Subscriber API running. Access /docs for Swagger UI.' };
});
// Health
server.get('/health', {
    schema: {
        description: 'Health check endpoint',
        response: {
            200: {
                type: 'object',
                properties: {
                    status: { type: 'string' },
                    timestamp: { type: 'string' },
                    timezone: { type: 'string' }
                }
            }
        }
    }
}, async () => {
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
                subscriberId: { type: 'string', example: 'SUB01' },
                callMinutes: { type: 'integer', minimum: 0, example: 45 },
                smsCount: { type: 'integer', minimum: 0, example: 12 },
                dataUsageMB: { type: 'integer', minimum: 0, example: 1500 }
            }
        },
        response: {
            201: {
                description: 'Successfully recorded',
                type: 'object',
                properties: {
                    success: { type: 'boolean' },
                    message: { type: 'string' },
                    data: {
                        type: 'object',
                        properties: {
                            id: { type: 'string' },
                            subscriberId: { type: 'string' },
                            callMinutes: { type: 'number' },
                            smsCount: { type: 'number' },
                            dataUsageMB: { type: 'number' },
                            timestamp: { type: 'string' }
                        }
                    }
                }
            }
        }
    }
}, async (request, reply) => {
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
server.get('/api/v1/usage', {
    schema: {
        description: 'Retrieve subscriber usage records',
        tags: ['Usage'],
        querystring: {
            type: 'object',
            properties: {
                subscriberId: { type: 'string', description: 'Filter by subscriber ID' }
            }
        }
    }
}, async (request, reply) => {
    const { subscriberId } = request.query;
    const records = db.getAll(subscriberId);
    return { success: true, count: records.length, data: records };
});
// Admin snapshot
server.post('/api/v1/admin/snapshot', {
    schema: {
        description: 'Manually trigger CSV snapshot and cleanup',
        tags: ['Admin']
    }
}, async () => {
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
    }
    catch (err) {
        server.log.error(err);
        process.exit(1);
    }
};
start();
