const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

require('dotenv').config();

const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'edulearn',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
});

async function runMigration() {
    try {
        const sqlPath = path.join(__dirname, 'universities.sql');
        const sql = fs.readFileSync(sqlPath, 'utf8');

        await pool.query(sql);
        console.log('✅ Universities and departments added successfully!');

        // Check counts
        const uniCount = await pool.query('SELECT COUNT(*) FROM universities');
        const deptCount = await pool.query('SELECT COUNT(*) FROM departments');

        console.log(`📚 Universities: ${uniCount.rows[0].count}`);
        console.log(`🏛️ Departments: ${deptCount.rows[0].count}`);

    } catch (error) {
        console.error('❌ Migration error:', error);
    } finally {
        await pool.end();
    }
}

runMigration();
