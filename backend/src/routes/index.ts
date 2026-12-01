import { Router } from 'express';
import { healthRoutes } from './health.routes.js';
import { listingsRoutes } from './listings.routes.js';
import { feedRoutes } from './feed.routes.js';
import { profileRoutes } from './profile.routes.js';
import { authRoutes } from './auth.routes.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { campusRoutes } from './campus.routes.js';
import { adminRoutes } from './admin.routes.js';
import { UserRole } from '../types/domain.js';
import { notificationsRoutes } from './notifications.routes.js';
import { digestRoutes } from './digest.routes.js';
import { moderationRoutes, reportsRoutes } from './moderation.routes.js';

export const routes = Router();
const protectedRoutes = Router();

// Public route register.
routes.use(healthRoutes);
routes.use('/auth', authRoutes);
routes.use('/digest', digestRoutes);

// Shared auth shell: register student-facing modules here.
protectedRoutes.use(requireAuth);
protectedRoutes.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store');
  next();
});
protectedRoutes.use('/listings', listingsRoutes);
protectedRoutes.use('/feed', feedRoutes);
protectedRoutes.use('/profile', profileRoutes);
protectedRoutes.use('/campus', campusRoutes);
protectedRoutes.use('/admin', requireRole([UserRole.Admin]), adminRoutes);
protectedRoutes.use('/notifications', notificationsRoutes);
protectedRoutes.use('/reports', reportsRoutes);
protectedRoutes.use('/moderation', requireRole([UserRole.Admin, UserRole.Moderator]), moderationRoutes);
routes.use(protectedRoutes);
