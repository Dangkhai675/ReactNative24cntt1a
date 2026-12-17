import 'dotenv/config';
import express from 'express';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import { connectDB } from './config/db';
import { setupSocketGateway } from './socket/roomManager';
import tableRoutes from './routes/table.routes';
import orderRoutes from './routes/order.routes';
import vietqrRoutes from './routes/vietqr.routes';
import authRoutes from './routes/auth.routes';
import sepayWebhookRoutes from './routes/sepay.webhook.routes';

const app = express();
const server = http.createServer(app);

// CORS Config
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5174';
app.use(cors({ origin: CLIENT_URL, credentials: true }));
app.use('/api/payments/webhooks/sepay', sepayWebhookRoutes);
app.use(express.json());

// Initialize Socket.io
export const io = new SocketIOServer(server, {
  cors: {
    origin: CLIENT_URL,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  },
});

// Setup Socket Gateway Rooms
setupSocketGateway(io);

// Health Check Endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    message: 'Smart Restaurant POS Backend API & WebSocket Server running!',
    timestamp: new Date().toISOString(),
  });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/tables', tableRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', vietqrRoutes);

const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => {
    server.listen(PORT, () => {
      console.log(`🚀 Server listening on http://localhost:${PORT}`);
      console.log(`⚡ WebSocket Server active on ws://localhost:${PORT}`);
    });
  })
  .catch((error: unknown) => {
    console.error('❌ Backend startup aborted because PostgreSQL is unavailable:', error);
    process.exitCode = 1;
  });
