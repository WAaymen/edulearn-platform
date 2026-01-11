import { Router } from 'express';
import pool from '../database/connection';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';

const router = Router();

// Get all courses
router.get('/', async (req, res) => {
    try {
        const { category, search } = req.query;

        let query = `
      SELECT c.*, u.name as teacher_name,
        (SELECT COUNT(*) FROM enrollments WHERE course_id = c.id) as enrolled_count,
        (SELECT COUNT(*) FROM pdfs WHERE course_id = c.id) as pdf_count
      FROM courses c
      LEFT JOIN users u ON c.teacher_id = u.id
      WHERE 1=1
    `;
        const params: any[] = [];

        if (category && category !== 'All') {
            params.push(category);
            query += ` AND c.category = $${params.length}`;
        }

        if (search) {
            params.push(`%${search}%`);
            query += ` AND (c.title ILIKE $${params.length} OR c.description ILIKE $${params.length})`;
        }

        query += ' ORDER BY c.created_at DESC';

        const result = await pool.query(query, params);

        res.json({ courses: result.rows });
    } catch (error) {
        console.error('Get courses error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get single course
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const courseResult = await pool.query(`
      SELECT c.*, u.name as teacher_name
      FROM courses c
      LEFT JOIN users u ON c.teacher_id = u.id
      WHERE c.id = $1
    `, [id]);

        if (courseResult.rows.length === 0) {
            return res.status(404).json({ error: 'Course not found' });
        }

        const course = courseResult.rows[0];

        // Get PDFs
        const pdfsResult = await pool.query(
            'SELECT * FROM pdfs WHERE course_id = $1 ORDER BY uploaded_at DESC',
            [id]
        );

        // Get enrolled count
        const enrolledResult = await pool.query(
            'SELECT COUNT(*) as count FROM enrollments WHERE course_id = $1',
            [id]
        );

        res.json({
            course: {
                ...course,
                pdfs: pdfsResult.rows,
                enrolled_count: parseInt(enrolledResult.rows[0].count),
            },
        });
    } catch (error) {
        console.error('Get course error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Create course (teacher/admin only)
router.post('/', authenticate, requireRole('teacher', 'admin'), async (req: AuthRequest, res) => {
    try {
        const { title, description, category, thumbnail, duration, total_lessons } = req.body;

        if (!title || !category) {
            return res.status(400).json({ error: 'Title and category are required' });
        }

        const result = await pool.query(
            `INSERT INTO courses (title, description, category, thumbnail, teacher_id, duration, total_lessons)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
            [title, description, category, thumbnail, req.user!.id, duration, total_lessons || 0]
        );

        res.status(201).json({ course: result.rows[0] });
    } catch (error) {
        console.error('Create course error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Update course
router.put('/:id', authenticate, requireRole('teacher', 'admin'), async (req: AuthRequest, res) => {
    try {
        const { id } = req.params;
        const { title, description, category, thumbnail, duration, total_lessons } = req.body;

        // Check ownership (admin can update any)
        if (req.user!.role !== 'admin') {
            const ownership = await pool.query(
                'SELECT id FROM courses WHERE id = $1 AND teacher_id = $2',
                [id, req.user!.id]
            );
            if (ownership.rows.length === 0) {
                return res.status(403).json({ error: 'Not authorized to update this course' });
            }
        }

        const result = await pool.query(
            `UPDATE courses SET 
        title = COALESCE($1, title),
        description = COALESCE($2, description),
        category = COALESCE($3, category),
        thumbnail = COALESCE($4, thumbnail),
        duration = COALESCE($5, duration),
        total_lessons = COALESCE($6, total_lessons),
        updated_at = NOW()
       WHERE id = $7
       RETURNING *`,
            [title, description, category, thumbnail, duration, total_lessons, id]
        );

        res.json({ course: result.rows[0] });
    } catch (error) {
        console.error('Update course error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Delete course
router.delete('/:id', authenticate, requireRole('teacher', 'admin'), async (req: AuthRequest, res) => {
    try {
        const { id } = req.params;

        // Check ownership
        if (req.user!.role !== 'admin') {
            const ownership = await pool.query(
                'SELECT id FROM courses WHERE id = $1 AND teacher_id = $2',
                [id, req.user!.id]
            );
            if (ownership.rows.length === 0) {
                return res.status(403).json({ error: 'Not authorized to delete this course' });
            }
        }

        await pool.query('DELETE FROM courses WHERE id = $1', [id]);

        res.json({ message: 'Course deleted successfully' });
    } catch (error) {
        console.error('Delete course error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get teacher's courses
router.get('/teacher/my-courses', authenticate, requireRole('teacher'), async (req: AuthRequest, res) => {
    try {
        const result = await pool.query(`
      SELECT c.*,
        (SELECT COUNT(*) FROM enrollments WHERE course_id = c.id) as enrolled_count,
        (SELECT COUNT(*) FROM pdfs WHERE course_id = c.id) as pdf_count
      FROM courses c
      WHERE c.teacher_id = $1
      ORDER BY c.created_at DESC
    `, [req.user!.id]);

        res.json({ courses: result.rows });
    } catch (error) {
        console.error('Get teacher courses error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

export default router;
