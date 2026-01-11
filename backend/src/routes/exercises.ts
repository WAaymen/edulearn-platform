import { Router } from 'express';
import pool from '../database/connection';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();

// ==================== EXERCISES ====================

// Get exercises for a lesson
router.get('/lesson/:lessonId', authenticate, async (req: AuthRequest, res) => {
    try {
        const { lessonId } = req.params;

        const result = await pool.query(`
            SELECT e.*, 
                   (SELECT COUNT(*) FROM exercise_submissions WHERE exercise_id = e.id) as submission_count
            FROM exercises e
            WHERE e.lesson_id = $1
            ORDER BY e.order_index
        `, [lessonId]);

        res.json({ exercises: result.rows });
    } catch (error) {
        console.error('Get exercises error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get single exercise with submission status for current user
router.get('/:id', authenticate, async (req: AuthRequest, res) => {
    try {
        const { id } = req.params;
        const userId = req.user!.id;

        const exerciseResult = await pool.query(`
            SELECT e.*, l.title as lesson_title, c.title as course_title
            FROM exercises e
            INNER JOIN lessons l ON l.id = e.lesson_id
            INNER JOIN courses c ON c.id = l.course_id
            WHERE e.id = $1
        `, [id]);

        if (exerciseResult.rows.length === 0) {
            return res.status(404).json({ error: 'Exercise not found' });
        }

        // Get user's submission if any
        const submissionResult = await pool.query(`
            SELECT * FROM exercise_submissions
            WHERE exercise_id = $1 AND student_id = $2
        `, [id, userId]);

        res.json({
            exercise: exerciseResult.rows[0],
            submission: submissionResult.rows[0] || null
        });
    } catch (error) {
        console.error('Get exercise error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Create exercise (teacher only)
router.post('/', authenticate, async (req: AuthRequest, res) => {
    try {
        if (req.user!.role !== 'teacher' && req.user!.role !== 'admin') {
            return res.status(403).json({ error: 'Only teachers can create exercises' });
        }

        const { lesson_id, title, description, instructions, max_grade, weight, due_date, is_required, order_index } = req.body;

        if (!lesson_id || !title) {
            return res.status(400).json({ error: 'lesson_id and title are required' });
        }

        const result = await pool.query(`
            INSERT INTO exercises (lesson_id, title, description, instructions, max_grade, weight, due_date, is_required, order_index)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            RETURNING *
        `, [
            lesson_id,
            title,
            description || null,
            instructions || null,
            max_grade || 20,
            weight || 1,
            due_date || null,
            is_required !== false,
            order_index || 0
        ]);

        res.status(201).json({ exercise: result.rows[0] });
    } catch (error) {
        console.error('Create exercise error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Update exercise
router.put('/:id', authenticate, async (req: AuthRequest, res) => {
    try {
        const { id } = req.params;
        const { title, description, instructions, max_grade, weight, due_date, is_required, order_index } = req.body;

        const result = await pool.query(`
            UPDATE exercises
            SET title = COALESCE($1, title),
                description = COALESCE($2, description),
                instructions = COALESCE($3, instructions),
                max_grade = COALESCE($4, max_grade),
                weight = COALESCE($5, weight),
                due_date = COALESCE($6, due_date),
                is_required = COALESCE($7, is_required),
                order_index = COALESCE($8, order_index),
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $9
            RETURNING *
        `, [title, description, instructions, max_grade, weight, due_date, is_required, order_index, id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Exercise not found' });
        }

        res.json({ exercise: result.rows[0] });
    } catch (error) {
        console.error('Update exercise error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Delete exercise
router.delete('/:id', authenticate, async (req: AuthRequest, res) => {
    try {
        const { id } = req.params;

        await pool.query('DELETE FROM exercises WHERE id = $1', [id]);
        res.json({ message: 'Exercise deleted successfully' });
    } catch (error) {
        console.error('Delete exercise error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// ==================== EXERCISE SUBMISSIONS ====================

// Submit exercise (student)
router.post('/:id/submit', authenticate, async (req: AuthRequest, res) => {
    try {
        const { id } = req.params;
        const { file_url, file_name, text_answer } = req.body;
        const studentId = req.user!.id;

        if (!file_url && !text_answer) {
            return res.status(400).json({ error: 'Either file_url or text_answer is required' });
        }

        // Check if exercise exists
        const exercise = await pool.query('SELECT * FROM exercises WHERE id = $1', [id]);
        if (exercise.rows.length === 0) {
            return res.status(404).json({ error: 'Exercise not found' });
        }

        // Check if late submission
        const isLate = exercise.rows[0].due_date && new Date() > new Date(exercise.rows[0].due_date);

        const result = await pool.query(`
            INSERT INTO exercise_submissions (exercise_id, student_id, file_url, file_name, text_answer, status)
            VALUES ($1, $2, $3, $4, $5, $6)
            ON CONFLICT (exercise_id, student_id) DO UPDATE SET
                file_url = EXCLUDED.file_url,
                file_name = EXCLUDED.file_name,
                text_answer = EXCLUDED.text_answer,
                submitted_at = CURRENT_TIMESTAMP,
                status = EXCLUDED.status
            RETURNING *
        `, [id, studentId, file_url || null, file_name || null, text_answer || null, isLate ? 'late' : 'submitted']);

        res.status(201).json({ submission: result.rows[0] });
    } catch (error) {
        console.error('Submit exercise error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get all submissions for an exercise (teacher)
router.get('/:id/submissions', authenticate, async (req: AuthRequest, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query(`
            SELECT es.*, u.name as student_name, u.email as student_email, u.avatar as student_avatar
            FROM exercise_submissions es
            INNER JOIN users u ON u.id = es.student_id
            WHERE es.exercise_id = $1
            ORDER BY es.submitted_at DESC
        `, [id]);

        res.json({ submissions: result.rows });
    } catch (error) {
        console.error('Get submissions error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Grade submission (teacher)
router.put('/submissions/:submissionId/grade', authenticate, async (req: AuthRequest, res) => {
    try {
        if (req.user!.role !== 'teacher' && req.user!.role !== 'admin') {
            return res.status(403).json({ error: 'Only teachers can grade submissions' });
        }

        const { submissionId } = req.params;
        const { grade, feedback } = req.body;

        if (grade === undefined || grade === null) {
            return res.status(400).json({ error: 'Grade is required' });
        }

        const result = await pool.query(`
            UPDATE exercise_submissions
            SET grade = $1,
                feedback = $2,
                graded_by = $3,
                graded_at = CURRENT_TIMESTAMP,
                status = 'graded'
            WHERE id = $4
            RETURNING *
        `, [grade, feedback || null, req.user!.id, submissionId]);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Submission not found' });
        }

        res.json({ submission: result.rows[0] });
    } catch (error) {
        console.error('Grade submission error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get student's all submissions (for their own view)
router.get('/student/my-submissions', authenticate, async (req: AuthRequest, res) => {
    try {
        const studentId = req.user!.id;

        const result = await pool.query(`
            SELECT es.*, e.title as exercise_title, e.max_grade,
                   l.title as lesson_title, c.title as course_title
            FROM exercise_submissions es
            INNER JOIN exercises e ON e.id = es.exercise_id
            INNER JOIN lessons l ON l.id = e.lesson_id
            INNER JOIN courses c ON c.id = l.course_id
            WHERE es.student_id = $1
            ORDER BY es.submitted_at DESC
        `, [studentId]);

        res.json({ submissions: result.rows });
    } catch (error) {
        console.error('Get my submissions error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get submissions pending grading (for teacher)
router.get('/teacher/pending', authenticate, async (req: AuthRequest, res) => {
    try {
        if (req.user!.role !== 'teacher' && req.user!.role !== 'admin') {
            return res.status(403).json({ error: 'Only teachers can view pending submissions' });
        }

        const teacherId = req.user!.id;

        const result = await pool.query(`
            SELECT es.*, e.title as exercise_title, e.max_grade,
                   l.title as lesson_title, c.title as course_title,
                   u.name as student_name, u.avatar as student_avatar
            FROM exercise_submissions es
            INNER JOIN exercises e ON e.id = es.exercise_id
            INNER JOIN lessons l ON l.id = e.lesson_id
            INNER JOIN courses c ON c.id = l.course_id
            INNER JOIN users u ON u.id = es.student_id
            WHERE c.teacher_id = $1 AND es.status IN ('submitted', 'late')
            ORDER BY es.submitted_at ASC
        `, [teacherId]);

        res.json({ submissions: result.rows });
    } catch (error) {
        console.error('Get pending submissions error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

export default router;
