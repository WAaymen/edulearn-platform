-- Demo Data Script for EduLearn App
-- ===============================================
-- This script creates complete demo data for screenshots

-- Step 1: Get University and Department IDs
-- Ibn Khaldoun University Tiaret
DO $$
DECLARE
    uni_id UUID;
    dept_id UUID;
    teacher_id UUID;
    student_id UUID;
    course1_id UUID;
    course2_id UUID;
    course3_id UUID;
    lesson1_id UUID;
    lesson2_id UUID;
    lesson3_id UUID;
    lesson4_id UUID;
    exercise1_id UUID;
    exercise2_id UUID;
    enrollment1_id UUID;
    enrollment2_id UUID;
    enrollment3_id UUID;
    diploma1_id UUID;
    room_id UUID;
BEGIN
    -- Get or create Ibn Khaldoun University
    SELECT id INTO uni_id FROM universities WHERE name ILIKE '%ابن خلدون%' OR name ILIKE '%Ibn Khaldoun%' LIMIT 1;
    IF uni_id IS NULL THEN
        INSERT INTO universities (name, town, country) VALUES ('جامعة ابن خلدون - تيارت', 'تيارت', 'الجزائر') RETURNING id INTO uni_id;
    END IF;

    -- Get or create Computer Science Department
    SELECT id INTO dept_id FROM departments WHERE name ILIKE '%حاسوب%' OR name ILIKE '%Computer%' LIMIT 1;
    IF dept_id IS NULL THEN
        INSERT INTO departments (name, name_ar) VALUES ('Computer Science', 'علوم الحاسوب') RETURNING id INTO dept_id;
    END IF;

    -- Get demo users
    SELECT id INTO teacher_id FROM users WHERE email = 'teacher@demo.com';
    SELECT id INTO student_id FROM users WHERE email = 'student@demo.com';

    -- Update demo users with university and department
    IF teacher_id IS NOT NULL THEN
        UPDATE users SET 
            university_id = uni_id, 
            department_id = dept_id,
            name = 'د. أحمد بن علي'
        WHERE id = teacher_id;
    END IF;

    IF student_id IS NOT NULL THEN
        UPDATE users SET 
            university_id = uni_id, 
            department_id = dept_id,
            name = 'محمد أمين'
        WHERE id = student_id;
    END IF;

    -- ===============================================
    -- Step 2: Create Demo Courses
    -- ===============================================
    
    -- Course 1: Programming Fundamentals
    INSERT INTO courses (id, title, description, category, teacher_id, duration, total_lessons, thumbnail)
    VALUES (
        gen_random_uuid(),
        'أساسيات البرمجة',
        'دورة شاملة لتعلم أساسيات البرمجة باستخدام لغة Python. تتضمن الدورة مفاهيم المتغيرات، الحلقات، الدوال، والهياكل البيانية.',
        'Programming',
        teacher_id,
        '12 ساعة',
        5,
        'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?w=400'
    ) RETURNING id INTO course1_id;

    -- Course 2: Web Development
    INSERT INTO courses (id, title, description, category, teacher_id, duration, total_lessons, thumbnail)
    VALUES (
        gen_random_uuid(),
        'تطوير تطبيقات الويب',
        'تعلم بناء مواقع وتطبيقات ويب احترافية باستخدام HTML, CSS, JavaScript و React.',
        'Mobile Development',
        teacher_id,
        '20 ساعة',
        6,
        'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=400'
    ) RETURNING id INTO course2_id;

    -- Course 3: Database Systems
    INSERT INTO courses (id, title, description, category, teacher_id, duration, total_lessons, thumbnail)
    VALUES (
        gen_random_uuid(),
        'قواعد البيانات',
        'دورة متكاملة في أنظمة قواعد البيانات العلائقية SQL و NoSQL.',
        'Data Science',
        teacher_id,
        '15 ساعة',
        4,
        'https://images.unsplash.com/photo-1544383835-bda2bc66a55d?w=400'
    ) RETURNING id INTO course3_id;

    -- ===============================================
    -- Step 3: Create Lessons for Course 1
    -- ===============================================
    
    INSERT INTO lessons (id, course_id, title, description, content_type, content_url, is_exercise, order_index)
    VALUES (gen_random_uuid(), course1_id, 'مقدمة في البرمجة', 'التعرف على مفهوم البرمجة وأهميتها', 'video', 'https://youtube.com/watch?v=demo1', false, 1)
    RETURNING id INTO lesson1_id;

    INSERT INTO lessons (id, course_id, title, description, content_type, content_url, is_exercise, order_index)
    VALUES (gen_random_uuid(), course1_id, 'المتغيرات وأنواع البيانات', 'شرح المتغيرات وكيفية استخدامها', 'pdf', 'https://example.com/lesson2.pdf', false, 2)
    RETURNING id INTO lesson2_id;

    INSERT INTO lessons (id, course_id, title, description, content_type, content_url, is_exercise, order_index)
    VALUES (gen_random_uuid(), course1_id, 'الحلقات التكرارية', 'For loop و While loop', 'video', 'https://youtube.com/watch?v=demo3', false, 3)
    RETURNING id INTO lesson3_id;

    INSERT INTO lessons (id, course_id, title, description, content_type, is_exercise, exercise_instructions, exercise_file_url, order_index)
    VALUES (gen_random_uuid(), course1_id, 'تمرين: برنامج الحاسبة', 'تطبيق عملي على ما تعلمته', 'text', true, 'قم بإنشاء برنامج حاسبة بسيطة تقوم بالعمليات الأربع الأساسية (جمع، طرح، ضرب، قسمة). يجب أن يطلب البرنامج من المستخدم إدخال رقمين واختيار العملية.', 'https://example.com/exercise1.pdf', 4)
    RETURNING id INTO exercise1_id;

    INSERT INTO lessons (id, course_id, title, description, content_type, content_url, is_exercise, order_index)
    VALUES (gen_random_uuid(), course1_id, 'الدوال Functions', 'كيفية إنشاء واستخدام الدوال', 'video', 'https://youtube.com/watch?v=demo5', false, 5);

    -- Lessons for Course 2
    INSERT INTO lessons (course_id, title, description, content_type, content_url, is_exercise, order_index)
    VALUES 
    (course2_id, 'مقدمة في HTML', 'أساسيات لغة HTML', 'video', 'https://youtube.com/watch?v=html1', false, 1),
    (course2_id, 'تنسيق الصفحات بـ CSS', 'تعلم CSS3', 'pdf', 'https://example.com/css.pdf', false, 2),
    (course2_id, 'JavaScript للمبتدئين', 'أساسيات JS', 'video', 'https://youtube.com/watch?v=js1', false, 3);

    INSERT INTO lessons (id, course_id, title, description, content_type, is_exercise, exercise_instructions, order_index)
    VALUES (gen_random_uuid(), course2_id, 'تمرين: إنشاء صفحة شخصية', 'مشروع تطبيقي', 'text', true, 'قم بإنشاء صفحة ويب شخصية تتضمن: صورتك، نبذة عنك، مهاراتك، ومعلومات الاتصال. استخدم HTML و CSS.', 4)
    RETURNING id INTO exercise2_id;

    -- Lessons for Course 3
    INSERT INTO lessons (course_id, title, description, content_type, content_url, is_exercise, order_index)
    VALUES 
    (course3_id, 'مفاهيم قواعد البيانات', 'المفاهيم الأساسية', 'video', 'https://youtube.com/watch?v=db1', false, 1),
    (course3_id, 'لغة SQL', 'استعلامات SQL', 'pdf', 'https://example.com/sql.pdf', false, 2),
    (course3_id, 'التصميم العلائقي', 'ERD و Normalization', 'video', 'https://youtube.com/watch?v=db3', false, 3),
    (course3_id, 'مشروع: نظام إدارة مكتبة', 'تطبيق عملي', 'text', true, 4);

    -- ===============================================
    -- Step 4: Enrollments
    -- ===============================================
    
    INSERT INTO enrollments (id, student_id, course_id, progress)
    VALUES (gen_random_uuid(), student_id, course1_id, 80)
    RETURNING id INTO enrollment1_id;

    INSERT INTO enrollments (id, student_id, course_id, progress)
    VALUES (gen_random_uuid(), student_id, course2_id, 100)
    RETURNING id INTO enrollment2_id;

    INSERT INTO enrollments (id, student_id, course_id, progress)
    VALUES (gen_random_uuid(), student_id, course3_id, 25)
    RETURNING id INTO enrollment3_id;

    -- ===============================================
    -- Step 5: Lesson Completions
    -- ===============================================
    
    -- Course 1: 4/5 lessons completed
    INSERT INTO lesson_completions (student_id, lesson_id) VALUES (student_id, lesson1_id) ON CONFLICT DO NOTHING;
    INSERT INTO lesson_completions (student_id, lesson_id) VALUES (student_id, lesson2_id) ON CONFLICT DO NOTHING;
    INSERT INTO lesson_completions (student_id, lesson_id) VALUES (student_id, lesson3_id) ON CONFLICT DO NOTHING;
    INSERT INTO lesson_completions (student_id, lesson_id) VALUES (student_id, exercise1_id) ON CONFLICT DO NOTHING;

    -- ===============================================
    -- Step 6: Submissions for Exercises
    -- ===============================================
    
    INSERT INTO submissions (student_id, lesson_id, file_url, status, grade, feedback)
    VALUES (
        student_id, 
        exercise1_id, 
        'https://edulearn.com/submissions/calculator_solution.pdf',
        'graded',
        85,
        'عمل ممتاز! الكود منظم جيداً. يمكن تحسين التعامل مع الأخطاء مثل القسمة على صفر.'
    );

    INSERT INTO submissions (student_id, lesson_id, file_url, status, grade, feedback)
    VALUES (
        student_id, 
        exercise2_id, 
        'https://edulearn.com/submissions/portfolio_page.pdf',
        'graded',
        92,
        'تصميم رائع وإبداعي! استخدام جيد للألوان. الصفحة متجاوبة مع جميع الأجهزة.'
    );

    -- ===============================================
    -- Step 7: Evaluations
    -- ===============================================
    
    INSERT INTO evaluations (student_id, course_id, score, diligence_status, feedback, graded_by)
    VALUES (
        student_id,
        course1_id,
        85,
        'excellent',
        'طالب مجتهد ومنظم. يشارك بفعالية في النقاشات ويسلم الواجبات في وقتها.',
        teacher_id
    );

    INSERT INTO evaluations (student_id, course_id, score, diligence_status, feedback, graded_by)
    VALUES (
        student_id,
        course2_id,
        92,
        'excellent',
        'أداء متميز! أظهر إبداعاً في المشاريع التطبيقية وفهماً عميقاً للمفاهيم.',
        teacher_id
    );

    INSERT INTO evaluations (student_id, course_id, score, diligence_status, feedback, graded_by)
    VALUES (
        student_id,
        course3_id,
        70,
        'good',
        'مستوى جيد. يحتاج لمزيد من التركيز على الجانب التطبيقي.',
        teacher_id
    );

    -- ===============================================
    -- Step 8: Diplomas
    -- ===============================================
    
    INSERT INTO diplomas (id, student_id, course_id, student_name, course_name, issued_by, diploma_number)
    VALUES (
        gen_random_uuid(),
        student_id,
        course2_id,
        'محمد أمين',
        'تطوير تطبيقات الويب',
        'د. أحمد بن علي',
        'DIP-2026-001'
    ) RETURNING id INTO diploma1_id;

    -- ===============================================
    -- Step 9: Chat Messages
    -- ===============================================
    
    -- Create a chat room
    INSERT INTO chat_rooms (id, course_id, participant1_id, participant2_id)
    VALUES (gen_random_uuid(), course1_id, student_id, teacher_id)
    RETURNING id INTO room_id;

    -- Add messages
    INSERT INTO messages (room_id, sender_id, content, created_at)
    VALUES 
    (room_id, student_id, 'السلام عليكم أستاذ، عندي سؤال حول تمرين الحاسبة', NOW() - INTERVAL '2 days'),
    (room_id, teacher_id, 'وعليكم السلام محمد، تفضل بسؤالك', NOW() - INTERVAL '2 days' + INTERVAL '5 minutes'),
    (room_id, student_id, 'كيف أتعامل مع حالة القسمة على صفر؟', NOW() - INTERVAL '2 days' + INTERVAL '10 minutes'),
    (room_id, teacher_id, 'سؤال ممتاز! يمكنك استخدام شرط if للتحقق من القيمة قبل القسمة. مثال: if divisor != 0 then divide', NOW() - INTERVAL '2 days' + INTERVAL '15 minutes'),
    (room_id, student_id, 'شكراً جزيلاً أستاذ، فهمت الآن', NOW() - INTERVAL '2 days' + INTERVAL '20 minutes'),
    (room_id, teacher_id, 'عفواً، لا تتردد في السؤال في أي وقت. بالتوفيق!', NOW() - INTERVAL '2 days' + INTERVAL '25 minutes'),
    (room_id, student_id, 'أستاذ، أنهيت التمرين وأرسلته', NOW() - INTERVAL '1 day'),
    (room_id, teacher_id, 'أحسنت! سأراجعه وأعطيك الدرجة قريباً', NOW() - INTERVAL '1 day' + INTERVAL '30 minutes'),
    (room_id, teacher_id, 'راجعت عملك، درجتك 85/100. عمل ممتاز مع بعض الملاحظات البسيطة', NOW() - INTERVAL '12 hours'),
    (room_id, student_id, 'شكراً أستاذ! سأعمل على تحسين الملاحظات', NOW() - INTERVAL '11 hours');

    -- ===============================================
    -- Step 10: Notifications
    -- ===============================================
    
    INSERT INTO notifications (user_id, type, title, message, is_read)
    VALUES 
    (student_id, 'grade', 'تم تصحيح تمرينك', 'حصلت على 85/100 في تمرين الحاسبة', false),
    (student_id, 'diploma', 'شهادة جديدة! 🎉', 'تهانينا! حصلت على شهادة إتمام دورة تطوير تطبيقات الويب', false),
    (student_id, 'message', 'رسالة من د. أحمد', 'راجعت عملك، درجتك 85/100...', true),
    (student_id, 'course', 'درس جديد متاح', 'تم إضافة درس جديد في دورة قواعد البيانات', false),
    (teacher_id, 'submission', 'تسليم جديد', 'الطالب محمد أمين أرسل حل تمرين الحاسبة', true),
    (teacher_id, 'message', 'رسالة من محمد أمين', 'السلام عليكم أستاذ...', true);

    -- ===============================================
    -- Step 11: Attendance Records
    -- ===============================================
    
    INSERT INTO course_visit_logs (student_id, course_id, enter_time, exit_time)
    VALUES 
    (student_id, course1_id, NOW() - INTERVAL '7 days', NOW() - INTERVAL '7 days' + INTERVAL '45 minutes'),
    (student_id, course1_id, NOW() - INTERVAL '5 days', NOW() - INTERVAL '5 days' + INTERVAL '1 hour'),
    (student_id, course1_id, NOW() - INTERVAL '3 days', NOW() - INTERVAL '3 days' + INTERVAL '30 minutes'),
    (student_id, course1_id, NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day' + INTERVAL '50 minutes'),
    (student_id, course2_id, NOW() - INTERVAL '6 days', NOW() - INTERVAL '6 days' + INTERVAL '1 hour 20 minutes'),
    (student_id, course2_id, NOW() - INTERVAL '4 days', NOW() - INTERVAL '4 days' + INTERVAL '55 minutes'),
    (student_id, course3_id, NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 days' + INTERVAL '25 minutes');

    RAISE NOTICE 'Demo data created successfully!';
    RAISE NOTICE 'University: جامعة ابن خلدون - تيارت';
    RAISE NOTICE 'Department: علوم الحاسوب';
    RAISE NOTICE 'Teacher: د. أحمد بن علي (teacher@demo.com)';
    RAISE NOTICE 'Student: محمد أمين (student@demo.com)';
    RAISE NOTICE 'Courses: 3 courses with lessons';
    RAISE NOTICE 'Progress: Course 1 (80%), Course 2 (100%), Course 3 (25%)';

END $$;
