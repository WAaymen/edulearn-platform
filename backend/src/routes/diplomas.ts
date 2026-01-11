import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import pool from '../database/connection';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';

const router = Router();

// Issue diploma
router.post('/issue', authenticate, async (req: AuthRequest, res) => {
    try {
        const { student_id, course_id, student_name, course_name } = req.body;

        // Security check: Only teacher/admin or the student themselves can issue
        if (req.user!.role !== 'teacher' && req.user!.role !== 'admin' && req.user!.id !== student_id) {
            return res.status(403).json({ error: 'Permission denied' });
        }

        if (!student_id || !course_id || !student_name || !course_name) {
            return res.status(400).json({ error: 'All fields are required' });
        }

        // Check if diploma already exists
        const existing = await pool.query(
            'SELECT id FROM diplomas WHERE student_id = $1 AND course_id = $2',
            [student_id, course_id]
        );

        if (existing.rows.length > 0) {
            return res.status(400).json({ error: 'Diploma already issued for this course' });
        }

        // Generate certificate number
        const certificateNumber = `CERT-${Date.now()}-${uuidv4().split('-')[0].toUpperCase()}`;

        const result = await pool.query(`
      INSERT INTO diplomas (student_id, course_id, student_name, course_name, certificate_number, issued_by)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `, [student_id, course_id, student_name, course_name, certificateNumber, req.user!.id]);

        res.status(201).json({ diploma: result.rows[0] });
    } catch (error) {
        console.error('Issue diploma error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get student's diplomas
router.get('/student/:studentId', authenticate, async (req: AuthRequest, res) => {
    try {
        const { studentId } = req.params;

        const result = await pool.query(`
      SELECT d.*, c.thumbnail as course_thumbnail
      FROM diplomas d
      LEFT JOIN courses c ON d.course_id = c.id
      WHERE d.student_id = $1
      ORDER BY d.issued_at DESC
    `, [studentId]);

        res.json({ diplomas: result.rows });
    } catch (error) {
        console.error('Get diplomas error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get diploma by ID
router.get('/:id', authenticate, async (req: AuthRequest, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query(`
      SELECT d.*, u.name as issued_by_name
      FROM diplomas d
      LEFT JOIN users u ON d.issued_by = u.id
      WHERE d.id = $1
    `, [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Diploma not found' });
        }

        res.json({ diploma: result.rows[0] });
    } catch (error) {
        console.error('Get diploma error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Verify diploma by certificate number
router.get('/verify/:certificateNumber', async (req, res) => {
    try {
        const { certificateNumber } = req.params;

        const result = await pool.query(`
      SELECT d.*, u.name as issued_by_name
      FROM diplomas d
      LEFT JOIN users u ON d.issued_by = u.id
      WHERE d.certificate_number = $1
    `, [certificateNumber]);

        if (result.rows.length === 0) {
            return res.status(404).json({ valid: false, error: 'Certificate not found' });
        }

        res.json({ valid: true, diploma: result.rows[0] });
    } catch (error) {
        console.error('Verify diploma error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

export default router;
