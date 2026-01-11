import { Router } from 'express';
import pool from '../database/connection';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();

// Get or create chat room
router.post('/room', authenticate, async (req: AuthRequest, res) => {
    try {
        const { course_id, other_user_id } = req.body;

        if (!other_user_id) {
            return res.status(400).json({ error: 'Other user ID is required' });
        }

        // Check if room exists
        let existing;
        if (course_id) {
            existing = await pool.query(`
                SELECT * FROM chat_rooms 
                WHERE course_id = $1 
                AND ((participant1_id = $2 AND participant2_id = $3) 
                    OR (participant1_id = $3 AND participant2_id = $2))
            `, [course_id, req.user!.id, other_user_id]);
        } else {
            existing = await pool.query(`
                SELECT * FROM chat_rooms 
                WHERE course_id IS NULL 
                AND ((participant1_id = $1 AND participant2_id = $2) 
                    OR (participant1_id = $2 AND participant2_id = $1))
            `, [req.user!.id, other_user_id]);
        }

        if (existing.rows.length > 0) {
            return res.json({ room: existing.rows[0] });
        }

        // Create new room
        const result = await pool.query(`
            INSERT INTO chat_rooms (course_id, participant1_id, participant2_id)
            VALUES ($1, $2, $3)
            RETURNING *
        `, [course_id || null, req.user!.id, other_user_id]);

        res.status(201).json({ room: result.rows[0] });
    } catch (error) {
        console.error('Create room error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get user's chat rooms with unread count
router.get('/rooms', authenticate, async (req: AuthRequest, res) => {
    try {
        const result = await pool.query(`
            SELECT cr.*,
                u1.name as participant1_name,
                u1.id as participant1_id,
                u2.name as participant2_name,
                u2.id as participant2_user_id,
                c.title as course_name,
                CASE 
                    WHEN cr.participant1_id = $1 THEN u2.name 
                    ELSE u1.name 
                END as other_user_name,
                CASE 
                    WHEN cr.participant1_id = $1 THEN u2.id 
                    ELSE u1.id 
                END as other_user_id,
                (
                    SELECT COUNT(*)::int FROM messages m
                    WHERE m.room_id = cr.id 
                    AND m.sender_id != $1
                    AND (m.created_at > COALESCE(
                        (SELECT last_read_at FROM chat_read_status WHERE room_id = cr.id AND user_id = $1),
                        '1970-01-01'
                    ))
                ) as unread_count
            FROM chat_rooms cr
            LEFT JOIN users u1 ON cr.participant1_id = u1.id
            LEFT JOIN users u2 ON cr.participant2_id = u2.id
            LEFT JOIN courses c ON cr.course_id = c.id
            WHERE cr.participant1_id = $1 OR cr.participant2_id = $1
            ORDER BY cr.last_message_at DESC NULLS LAST, cr.created_at DESC
        `, [req.user!.id]);

        res.json({ rooms: result.rows });
    } catch (error) {
        console.error('Get rooms error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get messages in a room
router.get('/room/:roomId/messages', authenticate, async (req: AuthRequest, res) => {
    try {
        const { roomId } = req.params;
        const { limit = 50, before } = req.query;

        // Verify user is participant
        const room = await pool.query(`
      SELECT * FROM chat_rooms 
      WHERE id = $1 AND (participant1_id = $2 OR participant2_id = $2)
    `, [roomId, req.user!.id]);

        if (room.rows.length === 0) {
            return res.status(403).json({ error: 'Not authorized to view this chat' });
        }

        let query = `
      SELECT m.*, u.name as sender_name
      FROM messages m
      JOIN users u ON m.sender_id = u.id
      WHERE m.room_id = $1
    `;
        const params: any[] = [roomId];

        if (before) {
            params.push(before);
            query += ` AND m.created_at < $${params.length}`;
        }

        params.push(limit);
        query += ` ORDER BY m.created_at DESC LIMIT $${params.length}`;

        const result = await pool.query(query, params);

        res.json({ messages: result.rows.reverse() });
    } catch (error) {
        console.error('Get messages error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Send message
router.post('/room/:roomId/messages', authenticate, async (req: AuthRequest, res) => {
    try {
        const { roomId } = req.params;
        const { text } = req.body;

        if (!text || !text.trim()) {
            return res.status(400).json({ error: 'Message text is required' });
        }

        // Verify user is participant
        const room = await pool.query(`
      SELECT * FROM chat_rooms 
      WHERE id = $1 AND (participant1_id = $2 OR participant2_id = $2)
    `, [roomId, req.user!.id]);

        if (room.rows.length === 0) {
            return res.status(403).json({ error: 'Not authorized to send messages in this chat' });
        }

        const result = await pool.query(`
      INSERT INTO messages (room_id, sender_id, text)
      VALUES ($1, $2, $3)
      RETURNING *
    `, [roomId, req.user!.id, text.trim()]);

        // Get sender name
        const message = result.rows[0];
        const user = await pool.query('SELECT name FROM users WHERE id = $1', [req.user!.id]);
        message.sender_name = user.rows[0].name;

        res.status(201).json({ message });
    } catch (error) {
        console.error('Send message error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Mark messages as read
router.post('/room/:roomId/read', authenticate, async (req: AuthRequest, res) => {
    try {
        const { roomId } = req.params;

        // Verify user is participant
        const room = await pool.query(`
            SELECT * FROM chat_rooms 
            WHERE id = $1 AND (participant1_id = $2 OR participant2_id = $2)
        `, [roomId, req.user!.id]);

        if (room.rows.length === 0) {
            return res.status(403).json({ error: 'Not authorized' });
        }

        // Update or insert read status
        await pool.query(`
            INSERT INTO chat_read_status (room_id, user_id, last_read_at)
            VALUES ($1, $2, NOW())
            ON CONFLICT (room_id, user_id) 
            DO UPDATE SET last_read_at = NOW()
        `, [roomId, req.user!.id]);

        res.json({ success: true });
    } catch (error) {
        console.error('Mark read error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Delete chat room
router.delete('/room/:roomId', authenticate, async (req: AuthRequest, res) => {
    try {
        const { roomId } = req.params;

        // Verify user is participant
        const room = await pool.query(`
            SELECT * FROM chat_rooms 
            WHERE id = $1 AND (participant1_id = $2 OR participant2_id = $2)
        `, [roomId, req.user!.id]);

        if (room.rows.length === 0) {
            return res.status(403).json({ error: 'Not authorized to delete this chat' });
        }

        // Delete messages first (due to foreign key)
        await pool.query('DELETE FROM messages WHERE room_id = $1', [roomId]);

        // Delete read status
        await pool.query('DELETE FROM chat_read_status WHERE room_id = $1', [roomId]);

        // Delete the room
        await pool.query('DELETE FROM chat_rooms WHERE id = $1', [roomId]);

        res.json({ success: true, message: 'Conversation deleted successfully' });
    } catch (error) {
        console.error('Delete room error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get total unread count for user
router.get('/unread-count', authenticate, async (req: AuthRequest, res) => {
    try {
        const result = await pool.query(`
            SELECT COALESCE(SUM(unread), 0)::int as total_unread FROM (
                SELECT (
                    SELECT COUNT(*) FROM messages m
                    WHERE m.room_id = cr.id 
                    AND m.sender_id != $1
                    AND (m.created_at > COALESCE(
                        (SELECT last_read_at FROM chat_read_status WHERE room_id = cr.id AND user_id = $1),
                        '1970-01-01'
                    ))
                ) as unread
                FROM chat_rooms cr
                WHERE cr.participant1_id = $1 OR cr.participant2_id = $1
            ) sub
        `, [req.user!.id]);

        res.json({ unreadCount: result.rows[0].total_unread });
    } catch (error) {
        console.error('Get unread count error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get users available for chat (filtered by university)
router.get('/available-users', authenticate, async (req: AuthRequest, res) => {
    try {
        const userId = req.user!.id;
        const userRole = req.user!.role;

        // Get current user's university
        const userResult = await pool.query(
            'SELECT department_id, university_id FROM users WHERE id = $1',
            [userId]
        );

        const userDepartmentId = userResult.rows[0]?.department_id;
        const userUniversityId = userResult.rows[0]?.university_id;

        let query = `
            SELECT u.id, u.name, u.email, u.role, u.avatar,
                   d.name as department_name,
                   uni.name as university_name
            FROM users u
            LEFT JOIN departments d ON u.department_id = d.id
            LEFT JOIN universities uni ON u.university_id = uni.id
            WHERE u.id != $1
        `;
        const params: any[] = [userId];

        // Teachers can only chat with users from the same university
        if (userRole === 'teacher' && userUniversityId) {
            query += ` AND (u.university_id = $2 OR u.role = 'admin')`;
            params.push(userUniversityId);
        }
        // Students can only chat with teachers/admins from the same university
        else if (userRole === 'student' && userUniversityId) {
            query += ` AND (
                (u.role IN ('teacher', 'admin') AND (u.university_id = $2 OR u.university_id IS NULL))
            )`;
            params.push(userUniversityId);
        }
        // Admins can chat with anyone
        // If no university is set, show all users

        query += ' ORDER BY u.role DESC, u.name ASC';

        const result = await pool.query(query, params);

        res.json({
            users: result.rows,
            currentUserDepartment: userDepartmentId,
            currentUserUniversity: userUniversityId
        });
    } catch (error) {
        console.error('Get available users error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

export default router;
