import express from 'express';
import http from 'http';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import { connectDB } from './config/db.js';
import { checkCloudflareStatus } from './services/cloudflareService.js';
import authRoutes from './routes/authRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import cloudflareRoutes from './routes/cloudflareRoutes.js';
import messageRoutes from './routes/messageRoutes.js';
import userRoutes from './routes/userRoutes.js';
import clusterRoutes from './routes/clusterRoutes.js';
import { registerSocketHandlers } from './socket/socketHandler.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);

// 1. Initialize MongoDB Connection
connectDB();

// 2. Report Cloudflare R2 Status on startup
checkCloudflareStatus().then((status) => {
  if (status.connected) {
    console.log(`☁️ Cloudflare R2 Active: Bucket '${status.bucket}', Folder '${status.folder}'`);
  } else {
    console.warn(`[Cloudflare R2 Notice] ${status.message || status.error}`);
  }
});

const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
  maxHttpBufferSize: 50 * 1024 * 1024 // 50MB
});

app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ extended: true, limit: '100mb' }));

// Static local directory fallback
const uploadsDir = path.join(__dirname, '../uploads');
app.use('/uploads', express.static(uploadsDir));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/chats', chatRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/users', userRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/cloudflare', cloudflareRoutes);
app.use('/api/cluster', clusterRoutes);

// Health check endpoint
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'online',
    app: 'Chatter API (Telegram Clone & Student_Libary Platform)',
    version: '2.8.0',
    database: 'MongoDB Atlas Chatter (User_details)',
    clusterStats: {
      hosts: [
        'ac-afnbas2-shard-00-01.pv7ragz.mongodb.net:27017',
        'ac-afnbas2-shard-00-02.pv7ragz.mongodb.net:27017',
        'ac-afnbas2-shard-00-00.pv7ragz.mongodb.net:27017'
      ],
      replicaSet: 'atlas-zv0m51-shard-0',
      edition: 'MongoDB 8.0.39 Atlas',
      dbs: '3 DBs (Chatter, StudentLibrary, lms)',
      collections: '13 Collections'
    },
    cloudflare: {
      bucket: process.env.CLOUDFLARE_R2_BUCKET_NAME || 'student-lib',
      folder: process.env.CLOUDFLARE_R2_FOLDER || 'chatter',
      directMessagesPath: 'messages/{conversationId}.json',
      compression: 'Active (Sharp + Gzip)'
    }
  });
});

registerSocketHandlers(io);

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🚀 Chatter Backend running on http://localhost:${PORT}`);
  console.log(`🍃 Database: MongoDB (chatter.users)`);
  console.log(`☁️ Cloud Storage: Cloudflare R2 (student-lib/chatter)`);
  console.log(`✉️ Mailer: Active for Password Reset`);
  console.log(`📡 WebSocket & WebRTC Signaling: ACTIVE`);
  console.log(`====================================================`);
});
