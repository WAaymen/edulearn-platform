const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'edulearn',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
});

async function addExerciseFileUrl() {
    try {
        await pool.query(`
            ALTER TABLE lessons ADD COLUMN IF NOT EXISTS exercise_file_url VARCHAR(500);
        `);
        console.log('✅ Added exercise_file_url column to lessons');
    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        await pool.end();
    }
}

addExerciseFileUrl();
