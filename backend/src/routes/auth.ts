import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../database/connection';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();

// Register
router.post('/register', async (req, res) => {
    try {
        const { email, password, name, role, university_id, department_id } = req.body;

        if (!email || !password || !name || !role) {
            return res.status(400).json({ error: 'All fields are required' });
        }

        if (!['student', 'teacher', 'admin'].includes(role)) {
            return res.status(400).json({ error: 'Invalid role' });
        }

        // For students and teachers, university and department are required
        if ((role === 'student' || role === 'teacher') && (!university_id || !department_id)) {
            return res.status(400).json({ error: 'University and Department are required' });
        }

        // Check if user exists
        const existingUser = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
        if (existingUser.rows.length > 0) {
            return res.status(400).json({ error: 'Email already registered' });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create user
        const result = await pool.query(
            `INSERT INTO users (email, password, name, role, university_id, department_id) 
             VALUES ($1, $2, $3, $4, $5, $6) 
             RETURNING id, email, name, role, university_id, department_id, created_at`,
            [email, hashedPassword, name, role, university_id || null, department_id || null]
        );

        const user = result.rows[0];

        // Get university and department names
        let universityName = null;
        let departmentName = null;

        if (user.university_id) {
            const uniResult = await pool.query('SELECT name FROM universities WHERE id = $1', [user.university_id]);
            if (uniResult.rows.length > 0) universityName = uniResult.rows[0].name;
        }

        if (user.department_id) {
            const deptResult = await pool.query('SELECT name FROM departments WHERE id = $1', [user.department_id]);
            if (deptResult.rows.length > 0) departmentName = deptResult.rows[0].name;
        }

        // Generate token
        const token = jwt.sign(
            { id: user.id, email: user.email, role: user.role },
            process.env.JWT_SECRET || 'default-secret',
            { expiresIn: '7d' }
        );

        res.status(201).json({
            message: 'User registered successfully',
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
                universityId: user.university_id,
                universityName,
                departmentId: user.department_id,
                departmentName,
            },
            token,
        });
    } catch (error) {
        console.error('Register error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Login
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required' });
        }

        // Find user with university and department
        const result = await pool.query(`
            SELECT u.id, u.email, u.password, u.name, u.role, u.avatar, 
                   u.university_id, u.department_id,
                   uni.name as university_name,
                   dept.name as department_name
            FROM users u
            LEFT JOIN universities uni ON u.university_id = uni.id
            LEFT JOIN departments dept ON u.department_id = dept.id
            WHERE u.email = $1
        `, [email]);

        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        const user = result.rows[0];

        // Check password
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        // Generate token
        const token = jwt.sign(
            { id: user.id, email: user.email, role: user.role },
            process.env.JWT_SECRET || 'default-secret',
            { expiresIn: '7d' }
        );

        res.json({
            message: 'Login successful',
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
                avatar: user.avatar,
                universityId: user.university_id,
                universityName: user.university_name,
                departmentId: user.department_id,
                departmentName: user.department_name,
            },
            token,
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get current user
router.get('/me', authenticate, async (req: AuthRequest, res) => {
    try {
        const result = await pool.query(`
            SELECT u.id, u.email, u.name, u.role, u.avatar, u.created_at,
                   u.university_id, u.department_id,
                   uni.name as university_name,
                   dept.name as department_name
            FROM users u
            LEFT JOIN universities uni ON u.university_id = uni.id
            LEFT JOIN departments dept ON u.department_id = dept.id
            WHERE u.id = $1
        `, [req.user!.id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        const user = result.rows[0];
        res.json({
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
                avatar: user.avatar,
                universityId: user.university_id,
                universityName: user.university_name,
                departmentId: user.department_id,
                departmentName: user.department_name,
                createdAt: user.created_at,
            }
        });
    } catch (error) {
        console.error('Get user error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Update profile
router.put('/profile', authenticate, async (req: AuthRequest, res) => {
    try {
        const { name, avatar } = req.body;

        const result = await pool.query(
            'UPDATE users SET name = COALESCE($1, name), avatar = COALESCE($2, avatar), updated_at = NOW() WHERE id = $3 RETURNING id, email, name, role, avatar',
            [name, avatar, req.user!.id]
        );

        res.json({ user: result.rows[0] });
    } catch (error) {
        console.error('Update profile error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

export default router;
