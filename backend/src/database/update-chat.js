const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'edulearn',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
});

async function updateChatRooms() {
    try {
        await pool.query(`
            ALTER TABLE chat_rooms ADD COLUMN IF NOT EXISTS last_message TEXT;
        `);
        await pool.query(`
            ALTER TABLE chat_rooms ADD COLUMN IF NOT EXISTS last_message_at TIMESTAMP;
        `);
        console.log('✅ Chat rooms table updated!');
    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        await pool.end();
    }
}

updateChatRooms();
