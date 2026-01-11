import pool from './connection';

/**
 * Setup Diploma Programs Tables
 * This adds the new diploma program system with:
 * - Diploma Programs (training plans)
 * - Program-Course relationships
 * - Program enrollments
 * - Exercises with grading
 * - Exercise submissions
 */
const setupDiplomaProgramTables = async () => {
    const client = await pool.connect();

    try {
        console.log('🎓 Setting up Diploma Programs tables...\n');

        // Diploma Programs table - The main training program
        await client.query(`
            CREATE TABLE IF NOT EXISTS diploma_programs (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                title VARCHAR(255) NOT NULL,
                description TEXT,
                teacher_id UUID REFERENCES users(id) ON DELETE CASCADE,
                passing_grade DECIMAL(4,2) DEFAULT 10.00,
                max_grade DECIMAL(4,2) DEFAULT 20.00,
                has_diploma BOOLEAN DEFAULT true,
                duration VARCHAR(100),
                thumbnail VARCHAR(500),
                status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('draft', 'active', 'completed', 'archived')),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);
        console.log('✅ Diploma Programs table created');

        // Program-Course relationship table
        await client.query(`
            CREATE TABLE IF NOT EXISTS program_courses (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                program_id UUID REFERENCES diploma_programs(id) ON DELETE CASCADE,
                course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
                order_index INTEGER DEFAULT 0,
                is_required BOOLEAN DEFAULT true,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(program_id, course_id)
            );
        `);
        console.log('✅ Program-Courses relationship table created');

        // Program Enrollments table - Students enrolled in programs
        await client.query(`
            CREATE TABLE IF NOT EXISTS program_enrollments (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                program_id UUID REFERENCES diploma_programs(id) ON DELETE CASCADE,
                student_id UUID REFERENCES users(id) ON DELETE CASCADE,
                enrolled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                completed_at TIMESTAMP,
                final_grade DECIMAL(4,2),
                status VARCHAR(20) DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'failed', 'withdrawn')),
                diploma_issued BOOLEAN DEFAULT false,
                diploma_issued_at TIMESTAMP,
                UNIQUE(program_id, student_id)
            );
        `);
        console.log('✅ Program Enrollments table created');

        // Exercises table - Exercises for each lesson
        await client.query(`
            CREATE TABLE IF NOT EXISTS exercises (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                lesson_id UUID REFERENCES lessons(id) ON DELETE CASCADE,
                title VARCHAR(255) NOT NULL,
                description TEXT,
                instructions TEXT,
                max_grade DECIMAL(4,2) DEFAULT 20.00,
                weight DECIMAL(4,2) DEFAULT 1.00,
                due_date TIMESTAMP,
                is_required BOOLEAN DEFAULT true,
                order_index INTEGER DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);
        console.log('✅ Exercises table created');

        // Exercise Submissions table - Student submissions with grades
        await client.query(`
            CREATE TABLE IF NOT EXISTS exercise_submissions (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                exercise_id UUID REFERENCES exercises(id) ON DELETE CASCADE,
                student_id UUID REFERENCES users(id) ON DELETE CASCADE,
                file_url TEXT,
                file_name VARCHAR(255),
                text_answer TEXT,
                grade DECIMAL(4,2),
                feedback TEXT,
                graded_by UUID REFERENCES users(id),
                submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                graded_at TIMESTAMP,
                status VARCHAR(20) DEFAULT 'submitted' CHECK (status IN ('submitted', 'graded', 'returned', 'late')),
                UNIQUE(exercise_id, student_id)
            );
        `);
        console.log('✅ Exercise Submissions table created');

        // Program Attendance (separate from course attendance)
        await client.query(`
            CREATE TABLE IF NOT EXISTS program_attendance (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                program_id UUID REFERENCES diploma_programs(id) ON DELETE CASCADE,
                student_id UUID REFERENCES users(id) ON DELETE CASCADE,
                session_date DATE NOT NULL,
                present BOOLEAN DEFAULT false,
                notes TEXT,
                marked_by UUID REFERENCES users(id),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(program_id, student_id, session_date)
            );
        `);
        console.log('✅ Program Attendance table created');

        // Create indexes for better performance
        await client.query(`
            CREATE INDEX IF NOT EXISTS idx_diploma_programs_teacher ON diploma_programs(teacher_id);
            CREATE INDEX IF NOT EXISTS idx_program_courses_program ON program_courses(program_id);
            CREATE INDEX IF NOT EXISTS idx_program_enrollments_program ON program_enrollments(program_id);
            CREATE INDEX IF NOT EXISTS idx_program_enrollments_student ON program_enrollments(student_id);
            CREATE INDEX IF NOT EXISTS idx_exercises_lesson ON exercises(lesson_id);
            CREATE INDEX IF NOT EXISTS idx_exercise_submissions_exercise ON exercise_submissions(exercise_id);
            CREATE INDEX IF NOT EXISTS idx_exercise_submissions_student ON exercise_submissions(student_id);
            CREATE INDEX IF NOT EXISTS idx_program_attendance_program ON program_attendance(program_id);
        `);
        console.log('✅ Indexes created');

        console.log('\n🎉 Diploma Programs setup completed successfully!');

    } catch (error) {
        console.error('❌ Error setting up Diploma Programs tables:', error);
        throw error;
    } finally {
        client.release();
        await pool.end();
    }
};

// Run setup
setupDiplomaProgramTables().catch(console.error);
