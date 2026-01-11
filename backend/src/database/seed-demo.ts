import pool from './connection';
import bcrypt from 'bcryptjs';

async function seedDemoData() {
    console.log('🚀 Starting ULTIMATE DETAILED demo data seeding...\n');

    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        // Step 1: Get University and Department
        let uniResult = await client.query(
            "SELECT id FROM universities WHERE name ILIKE '%ابن خلدون%' OR name ILIKE '%Ibn Khaldoun%' LIMIT 1"
        );
        let uniId = uniResult.rows[0]?.id;

        let deptResult = await client.query(
            "SELECT id FROM departments WHERE name ILIKE '%حاسوب%' OR name ILIKE '%Computer%' LIMIT 1"
        );
        let deptId = deptResult.rows[0]?.id;

        // Step 2: Get or Create Demo Users
        const hashedPassword = await bcrypt.hash('demo123', 10);

        let teacherResult = await client.query("SELECT id FROM users WHERE email = 'teacher@demo.com'");
        let teacherId = teacherResult.rows[0]?.id;

        let studentResult = await client.query("SELECT id FROM users WHERE email = 'student@demo.com'");
        let studentId = studentResult.rows[0]?.id;

        // Step 3: Deep Cleanup
        console.log('🧹 Performing deep cleanup of existing demo data...');
        await client.query("DELETE FROM notifications WHERE user_id = $1 OR user_id = $2", [studentId, teacherId]);
        await client.query("DELETE FROM attendance_logs WHERE student_id = $1", [studentId]);
        await client.query("DELETE FROM exercise_submissions WHERE student_id = $1", [studentId]);
        await client.query("DELETE FROM exercises WHERE lesson_id IN (SELECT id FROM lessons WHERE course_id IN (SELECT id FROM courses WHERE teacher_id = $1))", [teacherId]);
        await client.query("DELETE FROM submissions WHERE student_id = $1", [studentId]);
        await client.query("DELETE FROM lesson_completions WHERE student_id = $1", [studentId]);
        await client.query("DELETE FROM courses WHERE teacher_id = $1", [teacherId]);

        // Step 4: Create Detailed Courses
        console.log('\n📚 Creating highly detailed courses...');
        const courses = [
            {
                title: 'Management of Informatics Projects',
                desc: 'An advanced course covering IT project lifecycles, Agile/Scrum methodologies, risk assessment, and resource management. Students will learn to use industry-standard tools for tracking and delivery.',
                cat: 'Management',
                progress: 85,
                lessonsCount: 12
            },
            {
                title: 'Mobile App Development',
                desc: 'Comprehensive training in cross-platform mobile development using React Native and Expo. Topics include Navigation, State Management (Redux/Context), Native APIs, and performance optimization.',
                cat: 'Development',
                progress: 100,
                lessonsCount: 15
            },
            {
                title: 'Advanced XML and Web 2.0',
                desc: 'Mastering semi-structured data including XML, XSLT, and XSD. Exploring the evolution of the web into Web 2.0, AJAX, RESTful APIs, and modern data exchange formats like JSON.',
                cat: 'Web Development',
                progress: 70,
                lessonsCount: 10
            },
            {
                title: 'Software Maintenance',
                desc: 'Study of software evolution, legacy system refactoring, and maintenance patterns. Covering corrective, adaptive, perfective, and preventive maintenance strategies in large-scale software.',
                cat: 'Engineering',
                progress: 45,
                lessonsCount: 8
            },
            {
                title: 'Labor Legislation & Ethics',
                desc: 'Legal framework of employment in the Algerian tech sector. Professional ethics, intellectual property rights, data privacy laws, and social responsibility of informatics engineers.',
                cat: 'Legal & Ethics',
                progress: 60,
                lessonsCount: 6
            },
            {
                title: 'Scientific Writing Techniques',
                desc: 'Developing skills for writing academic papers, technical reports, and thesis documentation. Focus on LaTeX, citation styles, academic integrity, and effective presentation methods.',
                cat: 'General',
                progress: 90,
                lessonsCount: 10
            }
        ];

        const courseIds: string[] = [];
        for (const c of courses) {
            const res = await client.query(`
                INSERT INTO courses (title, description, category, teacher_id, duration, total_lessons, thumbnail)
                VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id
            `, [
                c.title,
                c.desc,
                c.cat,
                teacherId,
                '1 semester',
                c.lessonsCount,
                `https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800` // Using a fixed high-quality tech image
            ]);
            const cid = res.rows[0].id;
            courseIds.push(cid);

            // Step 4b: Enroll the student in these courses
            await client.query(`
                INSERT INTO enrollments (student_id, course_id, progress)
                VALUES ($1, $2, $3)
            `, [studentId, cid, c.progress]);
        }

        // Step 5: Detailed Lessons, Exercises and Submissions
        console.log('\n📖 Seeding detailed lessons and interactions...');
        for (let i = 0; i < courseIds.length; i++) {
            const cid = courseIds[i];

            // 5a. Regular Detailed Lessons
            const l1 = await client.query(`
                INSERT INTO lessons (course_id, title, description, content_type, content_url, order_index)
                VALUES ($1, $2, $3, $4, $5, $6) RETURNING id
            `, [cid, 'Chapter 1: Theory and Foundations', 'Introduction to the core theoretical framework and historical context of ' + courses[i].title, 'video', 'https://youtube.com/watch?v=intro_vid', 1]);

            const l2 = await client.query(`
                INSERT INTO lessons (course_id, title, description, content_type, content_url, order_index)
                VALUES ($1, $2, $3, $4, $5, $6) RETURNING id
            `, [cid, 'Chapter 2: Technical Specification', 'In-depth analysis of technical requirements and system boundaries.', 'pdf', 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf', 2]);

            const l3 = await client.query(`
                INSERT INTO lessons (course_id, title, description, content_type, content_url, order_index)
                VALUES ($1, $2, $3, $4, $5, $6) RETURNING id
            `, [cid, 'Supplementary Material: Industry Best Practices', 'A curated list of modern industry standards and case studies.', 'pdf', 'https://example.com/best_practices.pdf', 3]);

            // Mark some as completed for student
            if (i < 5) {
                await client.query("INSERT INTO lesson_completions (student_id, lesson_id) VALUES ($1, $2)", [studentId, l1.rows[0].id]);
                await client.query("INSERT INTO lesson_completions (student_id, lesson_id) VALUES ($1, $2)", [studentId, l2.rows[0].id]);
            }

            // 5b. Exercise System
            const lessonExRes = await client.query(`
                INSERT INTO lessons (course_id, title, description, content_type, is_exercise, exercise_instructions, order_index)
                VALUES ($1, $2, $3, $4, $5, $6, $7)
                RETURNING id
            `, [cid, 'Assignment 01: Implementation', 'Practical application of the concepts learned in the first three chapters.', 'text', true, 'Task: Develop a prototype demonstrating the core features. Requirements: 1. Clean code 2. Documentation 3. Video demo.', 4]);
            const lessonExId = lessonExRes.rows[0].id;

            const standaloneExRes = await client.query(`
                INSERT INTO exercises (lesson_id, title, description, instructions, max_grade, order_index)
                VALUES ($1, $2, $3, $4, $5, $6)
                RETURNING id
            `, [lessonExId, 'Mid-term Practical Evaluation', 'Mandatory evaluation for the first semester segment.', 'Upload your source code (ZIP) and a technical report (PDF).', 20, 1]);
            const exerciseId = standaloneExRes.rows[0].id;

            // 5c. Diverse Submissions
            if (i < 4) {
                // To Submissions Table
                const subStatus = ['graded', 'graded', 'pending', 'graded'][i];
                const subGrade = [18, 19, null, 17][i];
                await client.query(`
                    INSERT INTO submissions (lesson_id, student_id, file_url, status, grade, feedback)
                    VALUES ($1, $2, $3, $4, $5, $6)
                `, [lessonExId, studentId, `https://edulearn.com/subs/assign_${i}.pdf`, subStatus, subGrade, subStatus === 'graded' ? 'Excellent work, very professional.' : null]);

                // To Exercise Submissions (For Teacher View)
                const exStatus = ['submitted', 'graded', 'submitted', 'late'][i];
                const exGrade = [null, 18.5, null, 16][i];
                await client.query(`
                    INSERT INTO exercise_submissions (exercise_id, student_id, file_url, file_name, status, grade, feedback)
                    VALUES ($1, $2, $3, $4, $5, $6, $7)
                `, [exerciseId, studentId, `https://edulearn.com/ex/project_${i}.zip`, 'source_code.zip', exStatus, exGrade, exStatus === 'graded' ? 'Solid implementation.' : null]);
            }
        }

        // Step 6: Attendance Logs (Realistic History)
        console.log('\n📅 Creating realistic attendance logs...');
        const now = new Date();
        for (let day = 1; day <= 14; day++) {
            const date = new Date(now);
            date.setDate(now.getDate() - day);
            const courseIdx = Math.floor(Math.random() * 6);
            await client.query(`
                INSERT INTO attendance_logs (student_id, course_id, enter_time, exit_time, session_date)
                VALUES ($1, $2, $3, $4, $5)
            `, [
                studentId,
                courseIds[courseIdx],
                new Date(date.setHours(8, 30)),
                new Date(date.setHours(10, 30)),
                date.toISOString().split('T')[0]
            ]);
        }

        // Step 7: Notifications
        console.log('\n🔔 Seeding notifications for student...');
        const notifications = [
            { title: 'New Grade Available', msg: 'Your submission for Mobile App Development has been graded: 19/20.', type: 'grade' },
            { title: 'New Course Enrollment', msg: 'Welcome! You have been enrolled in Scientific Writing Techniques.', type: 'enrollment' },
            { title: 'Assignment Reminder', msg: 'The deadline for Software Maintenance Assignment 01 is tomorrow.', type: 'course' },
            { title: 'Diploma Issued! 🎓', msg: 'Congratulations! Your diploma for Mobile App Development is now available.', type: 'grade' }
        ];

        for (const n of notifications) {
            await client.query(`
                INSERT INTO notifications (user_id, title, message, type, is_read)
                VALUES ($1, $2, $3, $4, $5)
            `, [studentId, n.title, n.msg, n.type, Math.random() > 0.5]);
        }

        // Step 8: Rich Chat Conversation
        console.log('\n💬 Creating a professional chat history...');
        await client.query("DELETE FROM chat_rooms WHERE participant1_id = $1 OR participant2_id = $1", [studentId]);
        const room = await client.query(`
            INSERT INTO chat_rooms (course_id, participant1_id, participant2_id)
            VALUES ($1, $2, $3) RETURNING id
        `, [courseIds[1], studentId, teacherId]);
        const roomId = room.rows[0].id;

        const messages = [
            { sender: studentId, text: 'Good evening Dr. Ahmed, I have a question regarding the final project architecture.' },
            { sender: teacherId, text: 'Hello Mohamed, sure. What specifically?' },
            { sender: studentId, text: 'Should we stick to the Context API or is it better to implement Redux for complex state?' },
            { sender: teacherId, text: 'For this project size, Context API with useReducer is sufficient and cleaner.' },
            { sender: studentId, text: 'Understood. Is the offline-first capability mandatory?' },
            { sender: teacherId, text: 'It is highly recommended for a higher grade, but not strictly mandatory for the base pass.' },
            { sender: studentId, text: 'I will definitely implement it then. Thank you for the guidance!' },
            { sender: teacherId, text: 'You are welcome. Looking forward to your submission.' }
        ];

        for (const m of messages) {
            await client.query(`
                INSERT INTO messages (room_id, sender_id, text)
                VALUES ($1, $2, $3)
            `, [roomId, m.sender === studentId ? studentId : teacherId, m.text]);
        }

        await client.query('COMMIT');

        console.log('\n' + '='.repeat(50));
        console.log('🎉 ULTIMATE DETAILED DEMO DATA DEPLOYED!');
        console.log('='.repeat(50));
        console.log('✅ 6 Courses with Detailed Academic Descriptions');
        console.log('✅ 3 Lessons per course (PDF/Video/Manual)');
        console.log('✅ Multi-submission Exercise System (Graded/Pending)');
        console.log('✅ 14 Days of Attendance History');
        console.log('✅ Real-time Notification Logs');
        console.log('✅ Professional Chat History (8 Messages)');
        console.log('='.repeat(50));

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('❌ Error seeding detailed demo data:', error);
        throw error;
    } finally {
        client.release();
        await pool.end();
    }
}

seedDemoData().catch(console.error);
