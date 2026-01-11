# EduLearn Backend API

Node.js + Express + PostgreSQL backend for the EduLearn mobile app.

## Prerequisites

1. **Node.js** (v16 or higher)
2. **PostgreSQL** (v14 or higher)

## Quick Start

### 1. Install PostgreSQL

If you don't have PostgreSQL installed:
- **Windows**: Download from https://www.postgresql.org/download/windows/
- Or use Docker: `docker run --name postgres -e POSTGRES_PASSWORD=password -p 5432:5432 -d postgres`

### 2. Create Database

Open pgAdmin or psql and run:
```sql
CREATE DATABASE edulearn;
```

### 3. Configure Environment

Edit `.env` file with your database credentials:
```
DB_HOST=localhost
DB_PORT=5432
DB_NAME=edulearn
DB_USER=postgres
DB_PASSWORD=your_password_here
```

### 4. Install Dependencies

```bash
cd backend
npm install
```

### 5. Setup Database Tables

```bash
npm run db:setup
```

### 6. Seed Demo Data (Optional)

```bash
npm run db:seed
```

### 7. Start Server

```bash
npm run dev
```

Server will run on http://localhost:3000

## API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login user |
| GET | `/api/auth/me` | Get current user |
| PUT | `/api/auth/profile` | Update profile |

### Courses
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/courses` | Get all courses |
| GET | `/api/courses/:id` | Get single course |
| POST | `/api/courses` | Create course (teacher/admin) |
| PUT | `/api/courses/:id` | Update course |
| DELETE | `/api/courses/:id` | Delete course |

### Enrollments
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/enrollments/enroll` | Enroll in course |
| GET | `/api/enrollments/my-enrollments` | Get student enrollments |
| PUT | `/api/enrollments/progress/:id` | Update progress |

### Attendance
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/attendance/mark` | Mark attendance |
| GET | `/api/attendance/course/:id` | Get course attendance |
| GET | `/api/attendance/student/:id` | Get student attendance |

### Evaluations
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/evaluations` | Create/update evaluation |
| GET | `/api/evaluations/student/:id/course/:id` | Get evaluation |

### Diplomas
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/diplomas/issue` | Issue diploma |
| GET | `/api/diplomas/student/:id` | Get student diplomas |
| GET | `/api/diplomas/verify/:certNumber` | Verify certificate |

### Chat
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/chat/room` | Create/get chat room |
| GET | `/api/chat/rooms` | Get user's chat rooms |
| GET | `/api/chat/room/:id/messages` | Get messages |
| POST | `/api/chat/room/:id/messages` | Send message |

### PDFs
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/pdfs/course/:id` | Add PDF to course |
| GET | `/api/pdfs/course/:id` | Get course PDFs |
| DELETE | `/api/pdfs/:id` | Delete PDF |

## Demo Credentials

After running `npm run db:seed`:

| Role | Email | Password |
|------|-------|----------|
| Student | student@test.com | password123 |
| Teacher | teacher@test.com | password123 |
| Admin | admin@test.com | password123 |

## Project Structure

```
backend/
├── src/
│   ├── index.ts           # Server entry point
│   ├── database/
│   │   ├── connection.ts  # Database pool
│   │   ├── setup.ts       # Table creation
│   │   └── seed.ts        # Demo data
│   ├── middleware/
│   │   └── auth.ts        # JWT authentication
│   └── routes/
│       ├── index.ts       # Route aggregator
│       ├── auth.ts        # Auth routes
│       ├── courses.ts     # Course routes
│       ├── enrollments.ts # Enrollment routes
│       ├── attendance.ts  # Attendance routes
│       ├── evaluations.ts # Evaluation routes
│       ├── diplomas.ts    # Diploma routes
│       ├── chat.ts        # Chat routes
│       └── pdfs.ts        # PDF routes
├── .env                   # Environment config
├── package.json
└── tsconfig.json
```

## Connecting Mobile App

Update your mobile app's API configuration to point to your backend:

```typescript
// In mobile app config
const API_URL = 'http://YOUR_IP:3000/api';
```

For local development, use your computer's IP address (not localhost) so the mobile app can connect.
