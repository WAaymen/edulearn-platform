import { Router } from 'express';
import pool from '../database/connection';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';

const router = Router();

// Create lesson (Teacher)
router.post('/', authenticate, requireRole('teacher', 'admin'), async (req: AuthRequest, res) => {
    try {
        const { course_id, title, description, content_type, content_url, is_exercise, exercise_instructions, exercise_file_url, order_index } = req.body;

        const result = await pool.query(`
            INSERT INTO lessons (course_id, title, description, content_type, content_url, is_exercise, exercise_instructions, exercise_file_url, order_index)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            RETURNING *
        `, [course_id, title, description, content_type, content_url, is_exercise, exercise_instructions, exercise_file_url, order_index]);

        res.status(201).json({ lesson: result.rows[0] });
    } catch (error) {
        console.error('Create lesson error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Mark lesson as completed (Student)
router.post('/:lessonId/complete', authenticate, async (req: AuthRequest, res) => {
    try {
        const { lessonId } = req.params;

        // Check if lesson is an exercise
        const lessonCheck = await pool.query('SELECT is_exercise FROM lessons WHERE id = $1', [lessonId]);
        if (lessonCheck.rows[0]?.is_exercise) {
            return res.status(400).json({ error: 'Exercises must be submitted to be marked as completed' });
        }

        await pool.query(
            'INSERT INTO lesson_completions (student_id, lesson_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            [req.user!.id, lessonId]
        );

        // Update enrollment progress
        const lesson = await pool.query('SELECT course_id FROM lessons WHERE id = $1', [lessonId]);
        const courseId = lesson.rows[0].course_id;

        const totalResult = await pool.query('SELECT COUNT(*) FROM lessons WHERE course_id = $1', [courseId]);
        const completedResult = await pool.query('SELECT COUNT(*) FROM lesson_completions lc JOIN lessons l ON lc.lesson_id = l.id WHERE lc.student_id = $1 AND l.course_id = $2', [req.user!.id, courseId]);

        const totalCount = parseInt(totalResult.rows[0].count);
        const completedCount = parseInt(completedResult.rows[0].count);
        const progress = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

        await pool.query('UPDATE enrollments SET progress = $1, updated_at = NOW() WHERE student_id = $2 AND course_id = $3', [progress, req.user!.id, courseId]);

        res.json({ success: true, progress });
    } catch (error) {
        console.error('Complete lesson error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get lessons for a course
router.get('/course/:courseId', authenticate, async (req: AuthRequest, res) => {
    try {
        const { courseId } = req.params;
        const result = await pool.query(`
            SELECT * FROM lessons 
            WHERE course_id = $1 
            ORDER BY order_index ASC
        `, [courseId]);

        res.json({ lessons: result.rows });
    } catch (error) {
        console.error('Get lessons error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

export default router;
