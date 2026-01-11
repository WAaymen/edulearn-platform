import { Router } from 'express';
import authRoutes from './auth';
import coursesRoutes from './courses';
import enrollmentsRoutes from './enrollments';
import attendanceRoutes from './attendance';
import evaluationsRoutes from './evaluations';
import diplomasRoutes from './diplomas';
import chatRoutes from './chat';
import pdfsRoutes from './pdfs';
import universitiesRoutes from './universities';
import lessonsRoutes from './lessons';
import submissionsRoutes from './submissions';
import notificationsRoutes from './notifications';
import programsRoutes from './programs';
import exercisesRoutes from './exercises';

const router = Router();

router.use('/auth', authRoutes);
router.use('/courses', coursesRoutes);
router.use('/enrollments', enrollmentsRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/evaluations', evaluationsRoutes);
router.use('/diplomas', diplomasRoutes);
router.use('/chat', chatRoutes);
router.use('/pdfs', pdfsRoutes);
router.use('/lessons', lessonsRoutes);
router.use('/submissions', submissionsRoutes);
router.use('/notifications', notificationsRoutes);
router.use('/programs', programsRoutes);
router.use('/exercises', exercisesRoutes);
router.use('/', universitiesRoutes); // universities and departments

export default router;
