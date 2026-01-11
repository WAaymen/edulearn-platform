import { Router } from 'express';
import pool from '../database/connection';

const router = Router();

// Get all universities
router.get('/universities', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT *
            FROM universities
            ORDER BY name ASC
        `);

        res.json({ universities: result.rows });
    } catch (error) {
        console.error('Get universities error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get departments
router.get('/departments', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT * FROM departments ORDER BY name ASC
        `);

        res.json({ departments: result.rows });
    } catch (error) {
        console.error('Get departments error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

export default router;

