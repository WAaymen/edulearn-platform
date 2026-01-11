import { Router } from 'express';
import pool from '../database/connection';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { createNotification } from './notifications';

const router = Router();

// Enroll in a course
router.post('/enroll', authenticate, requireRole('student'), async (req: AuthRequest, res) => {
    try {
        const { course_id } = req.body;

        if (!course_id) {
            return res.status(400).json({ error: 'Course ID is required' });
        }

        // Check if already enrolled
        const existing = await pool.query(
            'SELECT id FROM enrollments WHERE student_id = $1 AND course_id = $2',
            [req.user!.id, course_id]
        );

        if (existing.rows.length > 0) {
            return res.status(400).json({ error: 'Already enrolled in this course' });
        }

        const result = await pool.query(
            'INSERT INTO enrollments (student_id, course_id) VALUES ($1, $2) RETURNING *',
            [req.user!.id, course_id]
        );

        res.status(201).json({ enrollment: result.rows[0] });
    } catch (error) {
        console.error('Enroll error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get student's enrollments
router.get('/my-enrollments', authenticate, async (req: AuthRequest, res) => {
    try {
        const result = await pool.query(`
      SELECT e.*, c.title, c.description, c.category, c.thumbnail, c.duration, c.total_lessons,
        u.name as teacher_name
      FROM enrollments e
      JOIN courses c ON e.course_id = c.id
      LEFT JOIN users u ON c.teacher_id = u.id
      WHERE e.student_id = $1
      ORDER BY e.enrolled_at DESC
    `, [req.user!.id]);

        res.json({ enrollments: result.rows });
    } catch (error) {
        console.error('Get enrollments error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Update progress
router.put('/progress/:id', authenticate, async (req: AuthRequest, res) => {
    try {
        const { id } = req.params;
        const { progress, completed_lesson } = req.body;

        // Verify ownership
        const enrollment = await pool.query(
            'SELECT * FROM enrollments WHERE id = $1 AND student_id = $2',
            [id, req.user!.id]
        );

        if (enrollment.rows.length === 0) {
            return res.status(404).json({ error: 'Enrollment not found' });
        }

        let query = 'UPDATE enrollments SET updated_at = NOW()';
        const params: any[] = [];
        let paramCount = 0;

        if (progress !== undefined) {
            paramCount++;
            params.push(progress);
            query += `, progress = $${paramCount}`;

            if (progress >= 100) {
                query += ', completed_at = NOW()';
            }
        }

        if (completed_lesson !== undefined) {
            paramCount++;
            params.push(completed_lesson);
            query += `, completed_lessons = array_append(completed_lessons, $${paramCount})`;
        }

        paramCount++;
        params.push(id);
        query += ` WHERE id = $${paramCount} RETURNING *`;

        const result = await pool.query(query, params);

        res.json({ enrollment: result.rows[0] });
    } catch (error) {
        console.error('Update progress error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get course enrollments (for teachers)
router.get('/course/:courseId', authenticate, requireRole('teacher', 'admin'), async (req: AuthRequest, res) => {
    try {
        const { courseId } = req.params;

        const result = await pool.query(`
      SELECT e.*, u.name as student_name, u.email as student_email
      FROM enrollments e
      JOIN users u ON e.student_id = u.id
      WHERE e.course_id = $1
      ORDER BY e.enrolled_at DESC
    `, [courseId]);

        res.json({ enrollments: result.rows });
    } catch (error) {
        console.error('Get course enrollments error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Teacher adds student to course
router.post('/add-student', authenticate, requireRole('teacher', 'admin'), async (req: AuthRequest, res) => {
    try {
        const { course_id, student_id } = req.body;

        if (!course_id || !student_id) {
            return res.status(400).json({ error: 'Course ID and Student ID are required' });
        }

        // Verify the course belongs to this teacher (or user is admin)
        const course = await pool.query(
            'SELECT * FROM courses WHERE id = $1',
            [course_id]
        );

        if (course.rows.length === 0) {
            return res.status(404).json({ error: 'Course not found' });
        }

        if (req.user!.role !== 'admin' && course.rows[0].teacher_id !== req.user!.id) {
            return res.status(403).json({ error: 'You can only add students to your own courses' });
        }

        // Verify student exists
        const student = await pool.query(
            'SELECT * FROM users WHERE id = $1 AND role = $2',
            [student_id, 'student']
        );

        if (student.rows.length === 0) {
            return res.status(404).json({ error: 'Student not found' });
        }

        // Check if already enrolled
        const existing = await pool.query(
            'SELECT id FROM enrollments WHERE student_id = $1 AND course_id = $2',
            [student_id, course_id]
        );

        if (existing.rows.length > 0) {
            return res.status(400).json({ error: 'Student already enrolled in this course' });
        }

        const result = await pool.query(
            'INSERT INTO enrollments (student_id, course_id) VALUES ($1, $2) RETURNING *',
            [student_id, course_id]
        );

        // Notify student
        await createNotification(
            student_id,
            'New Course Enrollment',
            `You have been enrolled in the course: ${course.rows[0].title}`,
            'enrollment',
            course_id
        );

        res.status(201).json({
            enrollment: result.rows[0],
            message: 'Student added successfully'
        });
    } catch (error) {
        console.error('Add student error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get all students (for teachers to add to courses - filtered by university)
router.get('/students', authenticate, requireRole('teacher', 'admin'), async (req: AuthRequest, res) => {
    try {
        // Get the teacher's university
        const teacherResult = await pool.query(
            'SELECT university_id FROM users WHERE id = $1',
            [req.user!.id]
        );

        const teacherUniversityId = teacherResult.rows[0]?.university_id;

        let query = `
            SELECT u.id, u.name, u.email, u.created_at,
                   uni.name as university_name,
                   dept.name as department_name
            FROM users u
            LEFT JOIN universities uni ON u.university_id = uni.id
            LEFT JOIN departments dept ON u.department_id = dept.id
            WHERE u.role = 'student'
        `;
        const params: any[] = [];

        // If teacher has a university, filter students by same university
        if (teacherUniversityId && req.user!.role === 'teacher') {
            query += ' AND u.university_id = $1';
            params.push(teacherUniversityId);
        }

        query += ' ORDER BY u.name ASC';

        const result = await pool.query(query, params);

        res.json({
            students: result.rows,
            teacherUniversityId: teacherUniversityId
        });
    } catch (error) {
        console.error('Get students error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Remove student from course
router.delete('/remove-student/:courseId/:studentId', authenticate, requireRole('teacher', 'admin'), async (req: AuthRequest, res) => {
    try {
        const { courseId, studentId } = req.params;

        // Verify the course belongs to this teacher
        const course = await pool.query(
            'SELECT * FROM courses WHERE id = $1',
            [courseId]
        );

        if (course.rows.length === 0) {
            return res.status(404).json({ error: 'Course not found' });
        }

        if (req.user!.role !== 'admin' && course.rows[0].teacher_id !== req.user!.id) {
            return res.status(403).json({ error: 'You can only remove students from your own courses' });
        }

        await pool.query(
            'DELETE FROM enrollments WHERE student_id = $1 AND course_id = $2',
            [studentId, courseId]
        );

        res.json({ message: 'Student removed successfully' });
    } catch (error) {
        console.error('Remove student error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

export default router;
