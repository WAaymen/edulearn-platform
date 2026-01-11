import pool from './connection';

const addUniversityDepartmentFields = async () => {
  const client = await pool.connect();

  try {
    console.log('🔧 Adding university and department fields to users table...\n');

    // Create universities table
    await client.query(`
      CREATE TABLE IF NOT EXISTS universities (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(255) UNIQUE NOT NULL,
        city VARCHAR(100),
        country VARCHAR(100) DEFAULT 'Algeria',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✅ Universities table created');

    // Create departments table
    await client.query(`
      CREATE TABLE IF NOT EXISTS departments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(255) NOT NULL,
        university_id UUID REFERENCES universities(id) ON DELETE CASCADE,
        description TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(name, university_id)
      );
    `);
    console.log('✅ Departments table created');

    // Add university_id and department_id columns to users table
    try {
      await client.query(`
                ALTER TABLE users ADD COLUMN university_id UUID REFERENCES universities(id) ON DELETE SET NULL;
            `);
      console.log('✅ Added university_id to users table');
    } catch (e: any) {
      if (e.code === '42701') { // Column already exists
        console.log('ℹ️ university_id column already exists');
      } else {
        throw e;
      }
    }

    try {
      await client.query(`
                ALTER TABLE users ADD COLUMN department_id UUID REFERENCES departments(id) ON DELETE SET NULL;
            `);
      console.log('✅ Added department_id to users table');
    } catch (e: any) {
      if (e.code === '42701') { // Column already exists
        console.log('ℹ️ department_id column already exists');
      } else {
        throw e;
      }
    }

    // Create indexes separately
    try {
      await client.query(`CREATE INDEX IF NOT EXISTS idx_users_university ON users(university_id);`);
      console.log('✅ Index idx_users_university created');
    } catch (e: any) {
      console.log('ℹ️ idx_users_university index:', e.message);
    }

    try {
      await client.query(`CREATE INDEX IF NOT EXISTS idx_users_department ON users(department_id);`);
      console.log('✅ Index idx_users_department created');
    } catch (e: any) {
      console.log('ℹ️ idx_users_department index:', e.message);
    }

    try {
      await client.query(`CREATE INDEX IF NOT EXISTS idx_departments_university ON departments(university_id);`);
      console.log('✅ Index idx_departments_university created');
    } catch (e: any) {
      console.log('ℹ️ idx_departments_university index:', e.message);
    }

    // Insert sample universities - check if city or town column exists
    try {
      // First try with city column (new structure)
      await client.query(`
                INSERT INTO universities (name, city, country) VALUES
                    ('جامعة الجزائر 1', 'الجزائر', 'الجزائر'),
                    ('جامعة وهران 1', 'وهران', 'الجزائر'),
                    ('جامعة قسنطينة 1', 'قسنطينة', 'الجزائر'),
                    ('جامعة باتنة 1', 'باتنة', 'الجزائر'),
                    ('جامعة سطيف 1', 'سطيف', 'الجزائر')
                ON CONFLICT (name) DO NOTHING;
            `);
      console.log('✅ Sample universities inserted');
    } catch (e: any) {
      // If city doesn't exist, try with town column (old structure)
      try {
        await client.query(`
                    INSERT INTO universities (name, town) VALUES
                        ('جامعة الجزائر 1', 'الجزائر'),
                        ('جامعة وهران 1', 'وهران'),
                        ('جامعة قسنطينة 1', 'قسنطينة'),
                        ('جامعة باتنة 1', 'باتنة'),
                        ('جامعة سطيف 1', 'سطيف')
                    ON CONFLICT (name) DO NOTHING;
                `);
        console.log('✅ Sample universities inserted (using town column)');
      } catch (e2: any) {
        console.log('ℹ️ Sample universities may already exist or structure differs');
      }
    }

    // Get first university id for sample departments
    const uniResult = await client.query(`SELECT id FROM universities LIMIT 1`);
    if (uniResult.rows.length > 0) {
      const uniId = uniResult.rows[0].id;

      try {
        await client.query(`
          INSERT INTO departments (name, university_id, description) VALUES
            ('علوم الحاسوب', $1, 'قسم علوم الحاسوب والذكاء الاصطناعي'),
            ('الرياضيات', $1, 'قسم الرياضيات والإحصاء'),
            ('الفيزياء', $1, 'قسم الفيزياء التطبيقية'),
            ('الكيمياء', $1, 'قسم الكيمياء العضوية والحيوية'),
            ('الأدب العربي', $1, 'قسم اللغة والأدب العربي')
          ON CONFLICT (name, university_id) DO NOTHING;
        `, [uniId]);
        console.log('✅ Sample departments inserted');
      } catch (e: any) {
        // If departments table has different structure, try with only name
        try {
          await client.query(`
            INSERT INTO departments (name) VALUES
              ('علوم الحاسوب'),
              ('الرياضيات'),
              ('الفيزياء'),
              ('الكيمياء'),
              ('الأدب العربي')
            ON CONFLICT DO NOTHING;
          `);
          console.log('✅ Sample departments inserted (name only)');
        } catch (e2: any) {
          console.log('ℹ️ Sample departments may already exist or structure differs');
        }
      }
    }

    console.log('\n🎉 University/Department setup completed successfully!');

  } catch (error) {
    console.error('❌ Error setting up university/department fields:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
};

// Run setup
addUniversityDepartmentFields().catch(console.error);
