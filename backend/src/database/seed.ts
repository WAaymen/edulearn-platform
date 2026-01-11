import pool from './connection';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';

const seedDatabase = async () => {
    const client = await pool.connect();

    try {
        console.log('🌱 Seeding database...\n');

        // Hash password
        const hashedPassword = await bcrypt.hash('password123', 10);

        // Create demo users
        const studentId = uuidv4();
        const teacherId = uuidv4();
        const adminId = uuidv4();

        await client.query(`
      INSERT INTO users (id, email, password, name, role) VALUES
      ($1, 'student@test.com', $4, 'Ahmed Student', 'student'),
      ($2, 'teacher@test.com', $4, 'Dr. Sarah Teacher', 'teacher'),
      ($3, 'admin@test.com', $4, 'Admin User', 'admin')
      ON CONFLICT (email) DO NOTHING;
    `, [studentId, teacherId, adminId, hashedPassword]);
        console.log('✅ Demo users created');

        // Create courses
        const course1Id = uuidv4();
        const course2Id = uuidv4();
        const course3Id = uuidv4();

        await client.query(`
      INSERT INTO courses (id, title, description, category, thumbnail, teacher_id, duration, total_lessons) VALUES
      ($1, 'React Native Masterclass', 'Learn to build mobile apps with React Native from scratch. This comprehensive course covers everything from basics to advanced concepts.', 'Development', 'https://images.unsplash.com/photo-1633356122544-f134324a6cee?w=800', $4, '12 weeks', 48),
      ($2, 'Python for Data Science', 'Master Python programming and data science fundamentals including pandas, numpy, and machine learning basics.', 'Data Science', 'https://images.unsplash.com/photo-1526379095098-d400fd0bf935?w=800', $4, '10 weeks', 40),
      ($3, 'UI/UX Design Fundamentals', 'Learn the principles of great user interface and user experience design. Create beautiful and functional designs.', 'Design', 'https://images.unsplash.com/photo-1561070791-2526d30994b5?w=800', $4, '8 weeks', 32)
      ON CONFLICT DO NOTHING;
    `, [course1Id, course2Id, course3Id, teacherId]);
        console.log('✅ Demo courses created');

        // Create PDFs for courses
        await client.query(`
      INSERT INTO pdfs (course_id, name, url, size) VALUES
      ($1, 'Getting Started with React Native.pdf', 'https://example.com/react-native-intro.pdf', '2.5 MB'),
      ($1, 'Components & Props Guide.pdf', 'https://example.com/components-props.pdf', '1.8 MB'),
      ($1, 'Navigation Patterns.pdf', 'https://example.com/navigation.pdf', '3.2 MB'),
      ($2, 'Python Basics Cheatsheet.pdf', 'https://example.com/python-basics.pdf', '1.5 MB'),
      ($2, 'Data Analysis with Pandas.pdf', 'https://example.com/pandas-guide.pdf', '4.1 MB'),
      ($3, 'Design Principles Handbook.pdf', 'https://example.com/design-principles.pdf', '5.0 MB')
      ON CONFLICT DO NOTHING;
    `, [course1Id, course2Id, course3Id]);
        console.log('✅ Demo PDFs created');

        // Create enrollments
        await client.query(`
      INSERT INTO enrollments (student_id, course_id, progress, completed_lessons) VALUES
      ($1, $2, 65, ARRAY[1,2,3,4,5,6,7,8,9,10]),
      ($1, $3, 30, ARRAY[1,2,3,4])
      ON CONFLICT DO NOTHING;
    `, [studentId, course1Id, course2Id]);
        console.log('✅ Demo enrollments created');

        // Create some attendance records
        const today = new Date().toISOString().split('T')[0];
        await client.query(`
      INSERT INTO attendance (course_id, student_id, date, present, marked_by) VALUES
      ($1, $2, $3, true, $4)
      ON CONFLICT DO NOTHING;
    `, [course1Id, studentId, today, teacherId]);
        console.log('✅ Demo attendance created');

        console.log('\n🎉 Database seeded successfully!');
        console.log('\n📋 Demo Credentials:');
        console.log('   Student: student@test.com / password123');
        console.log('   Teacher: teacher@test.com / password123');
        console.log('   Admin: admin@test.com / password123');

    } catch (error) {
        console.error('❌ Error seeding database:', error);
        throw error;
    } finally {
        client.release();
        await pool.end();
    }
};

// Run seed
seedDatabase().catch(console.error);
