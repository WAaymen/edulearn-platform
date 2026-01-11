import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import pool from '../database/connection';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';

const router = Router();

// ==================== DIPLOMA PROGRAMS ====================

// Get all programs (for teachers: their programs, for students: enrolled programs)
router.get('/', authenticate, async (req: AuthRequest, res) => {
    try {
        const userId = req.user!.id;
        const userRole = req.user!.role;

        let query = '';
        let params: any[] = [];

        if (userRole === 'teacher' || userRole === 'admin') {
            // Get programs created by this teacher
            query = `
                SELECT dp.*, 
                       u.name as teacher_name,
                       (SELECT COUNT(*) FROM program_courses WHERE program_id = dp.id) as course_count,
                       (SELECT COUNT(*) FROM program_enrollments WHERE program_id = dp.id) as student_count
                FROM diploma_programs dp
                LEFT JOIN users u ON dp.teacher_id = u.id
                WHERE dp.teacher_id = $1
                ORDER BY dp.created_at DESC
            `;
            params = [userId];
        } else {
            // Get programs student is enrolled in
            query = `
                SELECT dp.*, 
                       u.name as teacher_name,
                       pe.enrolled_at,
                       pe.status as enrollment_status,
                       pe.final_grade,
                       pe.diploma_issued,
                       (SELECT COUNT(*) FROM program_courses WHERE program_id = dp.id) as course_count
                FROM diploma_programs dp
                LEFT JOIN users u ON dp.teacher_id = u.id
                INNER JOIN program_enrollments pe ON pe.program_id = dp.id AND pe.student_id = $1
                ORDER BY pe.enrolled_at DESC
            `;
            params = [userId];
        }

        const result = await pool.query(query, params);
        res.json({ programs: result.rows });
    } catch (error) {
        console.error('Get programs error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get single program with details
router.get('/:id', authenticate, async (req: AuthRequest, res) => {
    try {
        const { id } = req.params;

        // Get program details
        const programResult = await pool.query(`
            SELECT dp.*, u.name as teacher_name
            FROM diploma_programs dp
            LEFT JOIN users u ON dp.teacher_id = u.id
            WHERE dp.id = $1
        `, [id]);

        if (programResult.rows.length === 0) {
            return res.status(404).json({ error: 'Program not found' });
        }

        // Get courses in this program
        const coursesResult = await pool.query(`
            SELECT c.*, pc.order_index, pc.is_required,
                   (SELECT COUNT(*) FROM lessons WHERE course_id = c.id) as lesson_count
            FROM program_courses pc
            INNER JOIN courses c ON c.id = pc.course_id
            WHERE pc.program_id = $1
            ORDER BY pc.order_index
        `, [id]);

        // Get enrolled students count
        const enrollmentResult = await pool.query(`
            SELECT COUNT(*) as student_count
            FROM program_enrollments
            WHERE program_id = $1
        `, [id]);

        res.json({
            program: {
                ...programResult.rows[0],
                courses: coursesResult.rows,
                studentCount: parseInt(enrollmentResult.rows[0].student_count)
            }
        });
    } catch (error) {
        console.error('Get program error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Create new diploma program (teacher/admin only)
router.post('/', authenticate, async (req: AuthRequest, res) => {
    try {
        if (req.user!.role !== 'teacher' && req.user!.role !== 'admin') {
            return res.status(403).json({ error: 'Only teachers can create programs' });
        }

        const { title, description, passing_grade, max_grade, has_diploma, duration, thumbnail, status } = req.body;

        if (!title) {
            return res.status(400).json({ error: 'Title is required' });
        }

        const result = await pool.query(`
            INSERT INTO diploma_programs (title, description, teacher_id, passing_grade, max_grade, has_diploma, duration, thumbnail, status)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            RETURNING *
        `, [
            title,
            description || null,
            req.user!.id,
            passing_grade || 10,
            max_grade || 20,
            has_diploma !== false,
            duration || null,
            thumbnail || null,
            status || 'active'
        ]);

        res.status(201).json({ program: result.rows[0] });
    } catch (error) {
        console.error('Create program error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Update diploma program
router.put('/:id', authenticate, async (req: AuthRequest, res) => {
    try {
        const { id } = req.params;
        const { title, description, passing_grade, max_grade, has_diploma, duration, thumbnail, status } = req.body;

        // Check ownership
        const ownership = await pool.query(
            'SELECT teacher_id FROM diploma_programs WHERE id = $1',
            [id]
        );

        if (ownership.rows.length === 0) {
            return res.status(404).json({ error: 'Program not found' });
        }

        if (ownership.rows[0].teacher_id !== req.user!.id && req.user!.role !== 'admin') {
            return res.status(403).json({ error: 'Not authorized' });
        }

        const result = await pool.query(`
            UPDATE diploma_programs
            SET title = COALESCE($1, title),
                description = COALESCE($2, description),
                passing_grade = COALESCE($3, passing_grade),
                max_grade = COALESCE($4, max_grade),
                has_diploma = COALESCE($5, has_diploma),
                duration = COALESCE($6, duration),
                thumbnail = COALESCE($7, thumbnail),
                status = COALESCE($8, status),
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $9
            RETURNING *
        `, [title, description, passing_grade, max_grade, has_diploma, duration, thumbnail, status, id]);

        res.json({ program: result.rows[0] });
    } catch (error) {
        console.error('Update program error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Delete diploma program
router.delete('/:id', authenticate, async (req: AuthRequest, res) => {
    try {
        const { id } = req.params;

        // Check ownership
        const ownership = await pool.query(
            'SELECT teacher_id FROM diploma_programs WHERE id = $1',
            [id]
        );

        if (ownership.rows.length === 0) {
            return res.status(404).json({ error: 'Program not found' });
        }

        if (ownership.rows[0].teacher_id !== req.user!.id && req.user!.role !== 'admin') {
            return res.status(403).json({ error: 'Not authorized' });
        }

        await pool.query('DELETE FROM diploma_programs WHERE id = $1', [id]);
        res.json({ message: 'Program deleted successfully' });
    } catch (error) {
        console.error('Delete program error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// ==================== PROGRAM COURSES ====================

// Add course to program
router.post('/:id/courses', authenticate, async (req: AuthRequest, res) => {
    try {
        const { id } = req.params;
        const { course_id, order_index, is_required } = req.body;

        if (!course_id) {
            return res.status(400).json({ error: 'course_id is required' });
        }

        // Check ownership
        const ownership = await pool.query(
            'SELECT teacher_id FROM diploma_programs WHERE id = $1',
            [id]
        );

        if (ownership.rows.length === 0) {
            return res.status(404).json({ error: 'Program not found' });
        }

        if (ownership.rows[0].teacher_id !== req.user!.id && req.user!.role !== 'admin') {
            return res.status(403).json({ error: 'Not authorized' });
        }

        const result = await pool.query(`
            INSERT INTO program_courses (program_id, course_id, order_index, is_required)
            VALUES ($1, $2, $3, $4)
            ON CONFLICT (program_id, course_id) DO UPDATE SET
                order_index = EXCLUDED.order_index,
                is_required = EXCLUDED.is_required
            RETURNING *
        `, [id, course_id, order_index || 0, is_required !== false]);

        res.status(201).json({ programCourse: result.rows[0] });
    } catch (error) {
        console.error('Add course to program error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Remove course from program
router.delete('/:id/courses/:courseId', authenticate, async (req: AuthRequest, res) => {
    try {
        const { id, courseId } = req.params;

        await pool.query(
            'DELETE FROM program_courses WHERE program_id = $1 AND course_id = $2',
            [id, courseId]
        );

        res.json({ message: 'Course removed from program' });
    } catch (error) {
        console.error('Remove course from program error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// ==================== PROGRAM ENROLLMENTS ====================

// Enroll student in program
router.post('/:id/enroll', authenticate, async (req: AuthRequest, res) => {
    try {
        const { id } = req.params;
        const { student_id } = req.body;

        // If teacher enrolling a student, use student_id from body
        // If student enrolling themselves, use their own id
        const targetStudentId = (req.user!.role === 'teacher' || req.user!.role === 'admin') && student_id
            ? student_id
            : req.user!.id;

        // Check if program exists
        const program = await pool.query('SELECT * FROM diploma_programs WHERE id = $1', [id]);
        if (program.rows.length === 0) {
            return res.status(404).json({ error: 'Program not found' });
        }

        // Check if already enrolled
        const existing = await pool.query(
            'SELECT * FROM program_enrollments WHERE program_id = $1 AND student_id = $2',
            [id, targetStudentId]
        );

        if (existing.rows.length > 0) {
            return res.status(400).json({ error: 'Already enrolled in this program' });
        }

        const result = await pool.query(`
            INSERT INTO program_enrollments (program_id, student_id)
            VALUES ($1, $2)
            RETURNING *
        `, [id, targetStudentId]);

        // Also enroll in all courses in this program
        const courses = await pool.query(
            'SELECT course_id FROM program_courses WHERE program_id = $1',
            [id]
        );

        for (const course of courses.rows) {
            await pool.query(`
                INSERT INTO enrollments (student_id, course_id)
                VALUES ($1, $2)
                ON CONFLICT (student_id, course_id) DO NOTHING
            `, [targetStudentId, course.course_id]);
        }

        res.status(201).json({ enrollment: result.rows[0] });
    } catch (error) {
        console.error('Enroll in program error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get enrolled students in program
router.get('/:id/students', authenticate, async (req: AuthRequest, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query(`
            SELECT pe.*, 
                   u.name as student_name, 
                   u.email as student_email,
                   u.avatar as student_avatar
            FROM program_enrollments pe
            INNER JOIN users u ON u.id = pe.student_id
            WHERE pe.program_id = $1
            ORDER BY pe.enrolled_at DESC
        `, [id]);

        res.json({ students: result.rows });
    } catch (error) {
        console.error('Get program students error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get student progress in program
router.get('/:id/students/:studentId/progress', authenticate, async (req: AuthRequest, res) => {
    try {
        const { id, studentId } = req.params;

        // Get all exercises in this program's courses
        const exercisesResult = await pool.query(`
            SELECT e.*, l.title as lesson_title, c.title as course_title,
                   es.grade, es.status as submission_status, es.submitted_at, es.graded_at
            FROM exercises e
            INNER JOIN lessons l ON l.id = e.lesson_id
            INNER JOIN courses c ON c.id = l.course_id
            INNER JOIN program_courses pc ON pc.course_id = c.id
            LEFT JOIN exercise_submissions es ON es.exercise_id = e.id AND es.student_id = $2
            WHERE pc.program_id = $1
            ORDER BY pc.order_index, e.order_index
        `, [id, studentId]);

        // Calculate overall grade
        let totalPoints = 0;
        let earnedPoints = 0;
        let gradedCount = 0;

        for (const ex of exercisesResult.rows) {
            if (ex.grade !== null) {
                totalPoints += parseFloat(ex.max_grade) * parseFloat(ex.weight || 1);
                earnedPoints += parseFloat(ex.grade) * parseFloat(ex.weight || 1);
                gradedCount++;
            }
        }

        const overallGrade = totalPoints > 0 ? (earnedPoints / totalPoints) * 20 : null;

        // Get attendance
        const attendanceResult = await pool.query(`
            SELECT * FROM program_attendance
            WHERE program_id = $1 AND student_id = $2
            ORDER BY session_date DESC
        `, [id, studentId]);

        const totalSessions = attendanceResult.rows.length;
        const presentSessions = attendanceResult.rows.filter(a => a.present).length;

        res.json({
            exercises: exercisesResult.rows,
            overallGrade,
            gradedExercises: gradedCount,
            totalExercises: exercisesResult.rows.length,
            attendance: {
                total: totalSessions,
                present: presentSessions,
                percentage: totalSessions > 0 ? (presentSessions / totalSessions) * 100 : 0
            }
        });
    } catch (error) {
        console.error('Get student progress error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// ==================== PROGRAM ATTENDANCE ====================

// Mark attendance for program session
router.post('/:id/attendance', authenticate, async (req: AuthRequest, res) => {
    try {
        const { id } = req.params;
        const { student_id, session_date, present, notes } = req.body;

        if (!student_id || !session_date) {
            return res.status(400).json({ error: 'student_id and session_date are required' });
        }

        const result = await pool.query(`
            INSERT INTO program_attendance (program_id, student_id, session_date, present, notes, marked_by)
            VALUES ($1, $2, $3, $4, $5, $6)
            ON CONFLICT (program_id, student_id, session_date) DO UPDATE SET
                present = EXCLUDED.present,
                notes = EXCLUDED.notes,
                marked_by = EXCLUDED.marked_by
            RETURNING *
        `, [id, student_id, session_date, present !== false, notes || null, req.user!.id]);

        res.json({ attendance: result.rows[0] });
    } catch (error) {
        console.error('Mark attendance error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get program attendance for a date
router.get('/:id/attendance/:date', authenticate, async (req: AuthRequest, res) => {
    try {
        const { id, date } = req.params;

        const result = await pool.query(`
            SELECT pa.*, u.name as student_name, u.avatar as student_avatar
            FROM program_attendance pa
            INNER JOIN users u ON u.id = pa.student_id
            WHERE pa.program_id = $1 AND pa.session_date = $2
        `, [id, date]);

        res.json({ attendance: result.rows });
    } catch (error) {
        console.error('Get attendance error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// ==================== CHECK & ISSUE DIPLOMA ====================

// Check if student qualifies for diploma and issue it
router.post('/:id/check-diploma/:studentId', authenticate, async (req: AuthRequest, res) => {
    try {
        const { id, studentId } = req.params;

        // Get program details
        const programResult = await pool.query(
            'SELECT * FROM diploma_programs WHERE id = $1',
            [id]
        );

        if (programResult.rows.length === 0) {
            return res.status(404).json({ error: 'Program not found' });
        }

        const program = programResult.rows[0];

        if (!program.has_diploma) {
            return res.json({ qualifies: false, reason: 'This program does not issue diplomas' });
        }

        // Get student enrollment
        const enrollmentResult = await pool.query(
            'SELECT * FROM program_enrollments WHERE program_id = $1 AND student_id = $2',
            [id, studentId]
        );

        if (enrollmentResult.rows.length === 0) {
            return res.status(404).json({ error: 'Student not enrolled in this program' });
        }

        const enrollment = enrollmentResult.rows[0];

        if (enrollment.diploma_issued) {
            return res.json({ qualifies: true, diplomaIssued: true, message: 'Diploma already issued' });
        }

        // Calculate overall grade
        const exercisesResult = await pool.query(`
            SELECT e.max_grade, e.weight, es.grade
            FROM exercises e
            INNER JOIN lessons l ON l.id = e.lesson_id
            INNER JOIN courses c ON c.id = l.course_id
            INNER JOIN program_courses pc ON pc.course_id = c.id
            LEFT JOIN exercise_submissions es ON es.exercise_id = e.id AND es.student_id = $2
            WHERE pc.program_id = $1 AND e.is_required = true
        `, [id, studentId]);

        let totalWeight = 0;
        let earnedPoints = 0;
        let allGraded = true;

        for (const ex of exercisesResult.rows) {
            const weight = parseFloat(ex.weight || 1);
            totalWeight += weight;
            if (ex.grade !== null) {
                earnedPoints += (parseFloat(ex.grade) / parseFloat(ex.max_grade)) * 20 * weight;
            } else {
                allGraded = false;
            }
        }

        if (!allGraded) {
            return res.json({
                qualifies: false,
                reason: 'Not all required exercises have been graded'
            });
        }

        const finalGrade = totalWeight > 0 ? earnedPoints / totalWeight : 0;
        const qualifies = finalGrade >= parseFloat(program.passing_grade);

        if (qualifies) {
            // Issue diploma
            const certificateNumber = `CERT-${Date.now()}-${uuidv4().split('-')[0].toUpperCase()}`;

            // Get student name
            const studentResult = await pool.query('SELECT name FROM users WHERE id = $1', [studentId]);
            const studentName = studentResult.rows[0]?.name || 'Unknown';

            // Create diploma record
            await pool.query(`
                INSERT INTO diplomas (student_id, course_id, student_name, course_name, certificate_number, issued_by)
                VALUES ($1, NULL, $2, $3, $4, $5)
            `, [studentId, studentName, program.title, certificateNumber, req.user!.id]);

            // Update enrollment
            await pool.query(`
                UPDATE program_enrollments
                SET diploma_issued = true,
                    diploma_issued_at = CURRENT_TIMESTAMP,
                    final_grade = $3,
                    status = 'completed',
                    completed_at = CURRENT_TIMESTAMP
                WHERE program_id = $1 AND student_id = $2
            `, [id, studentId, finalGrade]);

            return res.json({
                qualifies: true,
                diplomaIssued: true,
                finalGrade: finalGrade.toFixed(2),
                certificateNumber,
                message: 'Diploma issued successfully!'
            });
        } else {
            return res.json({
                qualifies: false,
                finalGrade: finalGrade.toFixed(2),
                passingGrade: program.passing_grade,
                reason: `Grade ${finalGrade.toFixed(2)}/20 is below passing grade of ${program.passing_grade}/20`
            });
        }
    } catch (error) {
        console.error('Check diploma error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

export default router;
