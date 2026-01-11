const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'edulearn',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
});

async function reworkAttendance() {
    try {
        // Create new attendance_logs table for session tracking
        await pool.query(`
            CREATE TABLE IF NOT EXISTS attendance_logs (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                student_id UUID NOT NULL REFERENCES users(id),
                course_id UUID NOT NULL REFERENCES courses(id),
                enter_time TIMESTAMP NOT NULL DEFAULT NOW(),
                exit_time TIMESTAMP,
                session_date DATE NOT NULL DEFAULT CURRENT_DATE
            );
        `);
        console.log('✅ Created attendance_logs table');

        // Optional: Keep the old attendance table if needed, or drop it
        // await pool.query('DROP TABLE IF EXISTS attendance CASCADE;');

    } catch (error) {
        console.error('❌ Error reworking attendance:', error);
    } finally {
        await pool.end();
    }
}

reworkAttendance();
