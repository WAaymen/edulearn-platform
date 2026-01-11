import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import routes from './routes';
import pool from './database/connection';

// Load environment variables
dotenv.config();

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 3000;

// Socket.io setup
const io = new SocketIOServer(server, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST'],
    },
});

// Store active users
const activeUsers = new Map<string, string>(); // {userId: socketId}

io.on('connection', (socket) => {
    console.log('🔌 User connected:', socket.id);

    // User joins with their ID
    socket.on('join', (userId: string) => {
        activeUsers.set(userId, socket.id);
        console.log(`👤 User ${userId} is now online`);
    });

    // Join a chat room
    socket.on('join_room', (roomId: string) => {
        socket.join(roomId);
        console.log(`📧 Socket ${socket.id} joined room ${roomId}`);
    });

    // Send message
    socket.on('send_message', async (data: {
        roomId: string;
        senderId: string;
        senderName: string;
        text: string;
    }) => {
        try {
            // Save message to database
            const result = await pool.query(
                `INSERT INTO messages (room_id, sender_id, text) 
                 VALUES ($1, $2, $3) 
                 RETURNING id, room_id, sender_id, text, created_at`,
                [data.roomId, data.senderId, data.text]
            );

            const message = result.rows[0];

            // Update last message in room
            await pool.query(
                `UPDATE chat_rooms SET last_message = $1, last_message_at = NOW() WHERE id = $2`,
                [data.text, data.roomId]
            );

            // Broadcast to room
            io.to(data.roomId).emit('new_message', {
                id: message.id,
                roomId: message.room_id,
                senderId: message.sender_id,
                senderName: data.senderName,
                text: message.text,
                createdAt: message.created_at,
            });

            console.log(`💬 Message sent in room ${data.roomId}`);
        } catch (error) {
            console.error('Error sending message:', error);
            socket.emit('error', { message: 'Failed to send message' });
        }
    });

    // Typing indicator
    socket.on('typing', (data: { roomId: string; userName: string }) => {
        socket.to(data.roomId).emit('user_typing', { userName: data.userName });
    });

    socket.on('stop_typing', (data: { roomId: string }) => {
        socket.to(data.roomId).emit('user_stop_typing');
    });

    // Disconnect
    socket.on('disconnect', () => {
        // Remove from active users
        for (const [userId, socketId] of activeUsers.entries()) {
            if (socketId === socket.id) {
                activeUsers.delete(userId);
                console.log(`👋 User ${userId} disconnected`);
                break;
            }
        }
    });
});

// Middleware
app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json());

// Health check
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        version: '1.0.0',
        activeConnections: io.engine.clientsCount,
    });
});

// API Routes
app.use('/api', routes);

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
});

// Error handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('Server error:', err);
    res.status(500).json({ error: 'Internal server error' });
});

// Start server
server.listen(PORT, () => {
    console.log(`
╔══════════════════════════════════════════════╗
║                                              ║
║   🎓 EduLearn API Server                     ║
║                                              ║
║   Server running on port ${PORT}                ║
║   http://localhost:${PORT}                      ║
║                                              ║
║   🔌 Socket.io: ENABLED                      ║
║                                              ║
║   Endpoints:                                 ║
║   POST   /api/auth/register                  ║
║   POST   /api/auth/login                     ║
║   GET    /api/courses                        ║
║   GET    /api/enrollments/my-enrollments     ║
║   POST   /api/chat/room                      ║
║                                              ║
╚══════════════════════════════════════════════╝
  `);
});

export { io };
export default app;
