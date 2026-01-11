const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'edulearn',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
});

async function addReadTracking() {
    try {
        // Add read_at column to track when messages were read
        await pool.query(`
            ALTER TABLE messages ADD COLUMN IF NOT EXISTS read_at TIMESTAMP;
        `);
        console.log('✅ Added read_at column to messages');

        // Add last_read_at to track when each user last read the chat
        await pool.query(`
            CREATE TABLE IF NOT EXISTS chat_read_status (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                room_id UUID REFERENCES chat_rooms(id) ON DELETE CASCADE,
                user_id UUID REFERENCES users(id) ON DELETE CASCADE,
                last_read_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(room_id, user_id)
            );
        `);
        console.log('✅ Created chat_read_status table');

        console.log('✅ Read tracking setup complete!');
    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        await pool.end();
    }
}

addReadTracking();
