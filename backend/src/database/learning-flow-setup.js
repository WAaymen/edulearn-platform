const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'edulearn',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
});

async function setupLearningFlow() {
    try {
        console.log('🚀 Setting up Learning Flow Tables...');

        // 1. Lessons Table (Replacing basic PDFs)
        await pool.query(`
            CREATE TABLE IF NOT EXISTS lessons (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
                title VARCHAR(255) NOT NULL,
                description TEXT,
                content_type VARCHAR(20) CHECK (content_type IN ('video', 'pdf', 'text')),
                content_url VARCHAR(500),
                is_exercise BOOLEAN DEFAULT false,
                exercise_instructions TEXT,
                order_index INTEGER DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);
        console.log('✅ Lessons table created');

        // 2. Submissions Table (For student exercises)
        await pool.query(`
            CREATE TABLE IF NOT EXISTS submissions (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                lesson_id UUID REFERENCES lessons(id) ON DELETE CASCADE,
                student_id UUID REFERENCES users(id) ON DELETE CASCADE,
                file_url VARCHAR(500) NOT NULL,
                grade INTEGER CHECK (grade >= 0 AND grade <= 100),
                feedback TEXT,
                status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'graded', 'rejected')),
                submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                graded_at TIMESTAMP,
                UNIQUE(lesson_id, student_id)
            );
        `);
        console.log('✅ Submissions table created');

        // 3. Lesson Completion Tracking
        await pool.query(`
            CREATE TABLE IF NOT EXISTS lesson_completions (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                student_id UUID REFERENCES users(id) ON DELETE CASCADE,
                lesson_id UUID REFERENCES lessons(id) ON DELETE CASCADE,
                completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(student_id, lesson_id)
            );
        `);
        console.log('✅ Lesson completions table created');

        console.log('🎉 Learning Flow setup successfully!');
    } catch (error) {
        console.error('❌ Error during setup:', error);
    } finally {
        await pool.end();
    }
}

setupLearningFlow();
