import { Router } from 'express';
import pool from '../database/connection';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';

const router = Router();

// Create or update evaluation
router.post('/', authenticate, requireRole('teacher', 'admin'), async (req: AuthRequest, res) => {
    try {
        const { course_id, student_id, score, diligence_status, feedback } = req.body;

        if (!course_id || !student_id) {
            return res.status(400).json({ error: 'Course ID and student ID are required' });
        }

        const result = await pool.query(`
      INSERT INTO evaluations (course_id, student_id, evaluator_id, score, diligence_status, feedback)
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (course_id, student_id)
      DO UPDATE SET 
        score = $4, 
        diligence_status = $5, 
        feedback = $6,
        evaluator_id = $3,
        evaluated_at = NOW()
      RETURNING *
    `, [course_id, student_id, req.user!.id, score, diligence_status, feedback]);

        res.json({ evaluation: result.rows[0] });
    } catch (error) {
        console.error('Create evaluation error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get student evaluation for a course
router.get('/student/:studentId/course/:courseId', authenticate, async (req: AuthRequest, res) => {
    try {
        const { studentId, courseId } = req.params;

        const result = await pool.query(`
      SELECT e.*, u.name as evaluator_name
      FROM evaluations e
      LEFT JOIN users u ON e.evaluator_id = u.id
      WHERE e.student_id = $1 AND e.course_id = $2
    `, [studentId, courseId]);

        if (result.rows.length === 0) {
            return res.json({ evaluation: null });
        }

        res.json({ evaluation: result.rows[0] });
    } catch (error) {
        console.error('Get evaluation error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get all evaluations for a course
router.get('/course/:courseId', authenticate, requireRole('teacher', 'admin'), async (req: AuthRequest, res) => {
    try {
        const { courseId } = req.params;

        const result = await pool.query(`
      SELECT e.*, u.name as student_name, u.email as student_email
      FROM evaluations e
      JOIN users u ON e.student_id = u.id
      WHERE e.course_id = $1
      ORDER BY e.evaluated_at DESC
    `, [courseId]);

        res.json({ evaluations: result.rows });
    } catch (error) {
        console.error('Get course evaluations error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get student's all evaluations
router.get('/student/:studentId', authenticate, async (req: AuthRequest, res) => {
    try {
        const { studentId } = req.params;

        const result = await pool.query(`
      SELECT e.*, c.title as course_title
      FROM evaluations e
      JOIN courses c ON e.course_id = c.id
      WHERE e.student_id = $1
      ORDER BY e.evaluated_at DESC
    `, [studentId]);

        res.json({ evaluations: result.rows });
    } catch (error) {
        console.error('Get student evaluations error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

export default router;
