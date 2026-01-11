import { Router } from 'express';
import pool from '../database/connection';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { createNotification } from './notifications';

const router = Router();

// Submit exercise (Student)
router.post('/', authenticate, async (req: AuthRequest, res) => {
    try {
        const { lesson_id, file_url } = req.body;

        const result = await pool.query(`
            INSERT INTO submissions (lesson_id, student_id, file_url)
            VALUES ($1, $2, $3)
            ON CONFLICT (lesson_id, student_id) 
            DO UPDATE SET file_url = $3, status = 'pending', submitted_at = NOW()
            RETURNING *
        `, [lesson_id, req.user!.id, file_url]);

        const submission = result.rows[0];

        // Automatically mark as complete in lesson_completions
        await pool.query(
            'INSERT INTO lesson_completions (student_id, lesson_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            [req.user!.id, lesson_id]
        );

        // Update enrollment progress
        const lesson = await pool.query('SELECT course_id FROM lessons WHERE id = $1', [lesson_id]);
        const courseId = lesson.rows[0].course_id;

        const totalResult = await pool.query('SELECT COUNT(*) FROM lessons WHERE course_id = $1', [courseId]);
        const completedResult = await pool.query('SELECT COUNT(*) FROM lesson_completions lc JOIN lessons l ON lc.lesson_id = l.id WHERE lc.student_id = $1 AND l.course_id = $2', [req.user!.id, courseId]);

        const progress = Math.round((parseInt(completedResult.rows[0].count) / parseInt(totalResult.rows[0].count)) * 100);

        await pool.query('UPDATE enrollments SET progress = $1, updated_at = NOW() WHERE student_id = $2 AND course_id = $3', [progress, req.user!.id, courseId]);

        // Notify teacher
        const courseResult = await pool.query(`
            SELECT c.title, c.teacher_id 
            FROM courses c 
            WHERE c.id = $1
        `, [courseId]);

        if (courseResult.rows.length > 0) {
            const { title, teacher_id } = courseResult.rows[0];
            if (teacher_id) {
                await createNotification(
                    teacher_id,
                    'New Submission',
                    `${req.user!.name} submitted a solution for course: ${title}`,
                    'submission',
                    courseId
                );
            }
        }

        res.status(201).json({ submission, progress });
    } catch (error) {
        console.error('Submit exercise error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Grade submission (Teacher)
router.post('/:submissionId/grade', authenticate, requireRole('teacher', 'admin'), async (req: AuthRequest, res) => {
    try {
        const { submissionId } = req.params;
        const { grade, feedback } = req.body;

        const result = await pool.query(`
            UPDATE submissions 
            SET grade = $1, feedback = $2, status = 'graded', graded_at = NOW()
            WHERE id = $3
            RETURNING *
        `, [grade, feedback, submissionId]);

        const submission = result.rows[0];

        // Notify student
        if (submission) {
            const lessonResult = await pool.query(`
                SELECT l.title, l.course_id 
                FROM lessons l 
                WHERE l.id = $1
            `, [submission.lesson_id]);

            if (lessonResult.rows.length > 0) {
                await createNotification(
                    submission.student_id,
                    'Assignment Graded',
                    `Your solution for ${lessonResult.rows[0].title} has been graded: ${grade}/100`,
                    'grade',
                    lessonResult.rows[0].course_id
                );
            }
        }

        res.json({ submission });
    } catch (error) {
        console.error('Grade submission error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get submissions for a lesson (Teacher)
router.get('/lesson/:lessonId', authenticate, requireRole('teacher', 'admin'), async (req: AuthRequest, res) => {
    try {
        const { lessonId } = req.params;
        const result = await pool.query(`
            SELECT s.*, u.name as student_name, u.email as student_email
            FROM submissions s
            JOIN users u ON s.student_id = u.id
            WHERE s.lesson_id = $1
            ORDER BY s.submitted_at DESC
        `, [lessonId]);
        res.json({ submissions: result.rows });
    } catch (error) {
        console.error('Get submissions error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

export default router;
