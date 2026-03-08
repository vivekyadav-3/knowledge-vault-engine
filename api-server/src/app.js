import express from 'express';
import cors from 'cors';
import jobRoutes from './routes/jobRoutes.js';
import { pool } from './db/db.js';

import { Server } from 'socket.io';
import http from 'http';
import { QueueEvents } from 'bullmq';
import { connection } from '../../shared/redis.js';
import { QUEUE_NAME } from '../../shared/constants.js';

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const PORT = process.env.PORT || 5000;

import path from 'path';

app.use(cors());
app.use(express.json());

// Serve the thumbnails statically
const workerDownloadsPath = path.join(process.cwd(), '../worker/downloads');
app.use('/worker/downloads', express.static(workerDownloadsPath));

app.use('/jobs', jobRoutes);

// BullMQ QueueEvents to listen to the Worker's progress without long-polling
const queueEvents = new QueueEvents(QUEUE_NAME, { connection });

queueEvents.on('completed', ({ jobId, returnvalue }) => {
  console.log(`Job ${jobId} completed globally! Broadcasting to UI...`);
  io.emit('job-updated', { queueJobId: jobId, status: 'completed' });
});

queueEvents.on('failed', ({ jobId, failedReason }) => {
  console.log(`Job ${jobId} failed globally! Broadcasting to UI...`);
  io.emit('job-updated', { queueJobId: jobId, status: 'failed' });
});

io.on('connection', (socket) => {
  console.log('New Dashboard Client Connected via WebSocket!');
});

// Initialize DB schema on startup matching the assignment required table
const initDB = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS jobs (
      id SERIAL PRIMARY KEY,
      type VARCHAR(50) NOT NULL,
      status VARCHAR(50) NOT NULL,
      result JSONB,
      created_at TIMESTAMP DEFAULT NOW(),
      completed_at TIMESTAMP
    );
  `);
  console.log('Database initialized');
};

server.listen(PORT, async () => {
  console.log(`API Server & WebSockets running on port ${PORT}`);
  await initDB();
});
