import { Router } from 'express';
import pool from '../database/connection';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';

const router = Router();

// Add PDF to course
router.post('/course/:courseId', authenticate, requireRole('teacher', 'admin'), async (req: AuthRequest, res) => {
    try {
        const { courseId } = req.params;
        const { name, url, size } = req.body;

        if (!name || !url) {
            return res.status(400).json({ error: 'Name and URL are required' });
        }

        // Verify course ownership
        if (req.user!.role !== 'admin') {
            const course = await pool.query(
                'SELECT id FROM courses WHERE id = $1 AND teacher_id = $2',
                [courseId, req.user!.id]
            );
            if (course.rows.length === 0) {
                return res.status(403).json({ error: 'Not authorized' });
            }
        }

        const result = await pool.query(
            'INSERT INTO pdfs (course_id, name, url, size) VALUES ($1, $2, $3, $4) RETURNING *',
            [courseId, name, url, size]
        );

        res.status(201).json({ pdf: result.rows[0] });
    } catch (error) {
        console.error('Add PDF error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get course PDFs
router.get('/course/:courseId', authenticate, async (req: AuthRequest, res) => {
    try {
        const { courseId } = req.params;

        const result = await pool.query(
            'SELECT * FROM pdfs WHERE course_id = $1 ORDER BY uploaded_at DESC',
            [courseId]
        );

        res.json({ pdfs: result.rows });
    } catch (error) {
        console.error('Get PDFs error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Delete PDF
router.delete('/:id', authenticate, requireRole('teacher', 'admin'), async (req: AuthRequest, res) => {
    try {
        const { id } = req.params;

        // Get PDF and verify ownership
        const pdf = await pool.query('SELECT * FROM pdfs WHERE id = $1', [id]);

        if (pdf.rows.length === 0) {
            return res.status(404).json({ error: 'PDF not found' });
        }

        if (req.user!.role !== 'admin') {
            const course = await pool.query(
                'SELECT id FROM courses WHERE id = $1 AND teacher_id = $2',
                [pdf.rows[0].course_id, req.user!.id]
            );
            if (course.rows.length === 0) {
                return res.status(403).json({ error: 'Not authorized' });
            }
        }

        await pool.query('DELETE FROM pdfs WHERE id = $1', [id]);

        res.json({ message: 'PDF deleted successfully' });
    } catch (error) {
        console.error('Delete PDF error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

export default router;
