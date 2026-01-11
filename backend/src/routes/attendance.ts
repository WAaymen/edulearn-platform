import { Router } from 'express';
import pool from '../database/connection';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';

const router = Router();

// Mark attendance
router.post('/mark', authenticate, requireRole('teacher', 'admin'), async (req: AuthRequest, res) => {
    try {
        const { course_id, student_id, date, present } = req.body;

        if (!course_id || !student_id || !date) {
            return res.status(400).json({ error: 'Course ID, student ID, and date are required' });
        }

        const result = await pool.query(`
      INSERT INTO attendance (course_id, student_id, date, present, marked_by)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (course_id, student_id, date)
      DO UPDATE SET present = $4, marked_by = $5
      RETURNING *
    `, [course_id, student_id, date, present ?? false, req.user!.id]);

        res.json({ attendance: result.rows[0] });
    } catch (error) {
        console.error('Mark attendance error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get course attendance
router.get('/course/:courseId', authenticate, async (req: AuthRequest, res) => {
    try {
        const { courseId } = req.params;
        const { date } = req.query;

        let query = `
      SELECT a.*, u.name as student_name, u.email as student_email
      FROM attendance a
      JOIN users u ON a.student_id = u.id
      WHERE a.course_id = $1
    `;
        const params: any[] = [courseId];

        if (date) {
            params.push(date);
            query += ` AND a.date = $${params.length}`;
        }

        query += ' ORDER BY a.date DESC, u.name ASC';

        const result = await pool.query(query, params);

        res.json({ attendance: result.rows });
    } catch (error) {
        console.error('Get attendance error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get student's attendance
router.get('/student/:studentId', authenticate, async (req: AuthRequest, res) => {
    try {
        const { studentId } = req.params;
        const { course_id } = req.query;

        let query = 'SELECT * FROM attendance WHERE student_id = $1';
        const params: any[] = [studentId];

        if (course_id) {
            params.push(course_id);
            query += ` AND course_id = $${params.length}`;
        }

        query += ' ORDER BY date DESC';

        const result = await pool.query(query, params);

        // Calculate stats
        const total = result.rows.length;
        const present = result.rows.filter((r: any) => r.present).length;
        const percentage = total > 0 ? Math.round((present / total) * 100) : 0;

        res.json({
            attendance: result.rows,
            stats: { total, present, absent: total - present, percentage },
        });
    } catch (error) {
        console.error('Get student attendance error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// --- New Session-Based Attendance ---

// Start a session (Student enters course)
router.post('/session/start', authenticate, async (req: AuthRequest, res) => {
    try {
        const { course_id } = req.body;
        const student_id = req.user!.id;

        const result = await pool.query(`
            INSERT INTO attendance_logs (student_id, course_id, enter_time)
            VALUES ($1, $2, NOW())
            RETURNING id
        `, [student_id, course_id]);

        res.json({ sessionId: result.rows[0].id });
    } catch (error) {
        console.error('Start session error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// End a session (Student leaves course)
router.post('/session/end', authenticate, async (req: AuthRequest, res) => {
    try {
        const { sessionId } = req.body;
        await pool.query(`
            UPDATE attendance_logs 
            SET exit_time = NOW() 
            WHERE id = $1 AND student_id = $2
        `, [sessionId, req.user!.id]);

        res.json({ success: true });
    } catch (error) {
        console.error('End session error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get session logs for a course (Teacher/Admin)
router.get('/logs/course/:courseId', authenticate, requireRole('teacher', 'admin'), async (req: AuthRequest, res) => {
    try {
        const { courseId } = req.params;
        const result = await pool.query(`
            SELECT al.*, u.name as student_name, u.email as student_email
            FROM attendance_logs al
            JOIN users u ON al.student_id = u.id
            WHERE al.course_id = $1
            ORDER BY al.enter_time DESC
        `, [courseId]);

        res.json({ logs: result.rows });
    } catch (error) {
        console.error('Get logs error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

export default router;
