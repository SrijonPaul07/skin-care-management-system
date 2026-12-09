import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import { pool } from './db/pool';
import { errorHandler, notFoundHandler } from './middleware/error';
import authRoutes from './routes/auth.routes';
import referenceRoutes from './routes/reference.routes';
import profileRoutes from './routes/profile.routes';
import productRoutes from './routes/products.routes';
import categoryRoutes from './routes/categories.routes';
import myProductRoutes from './routes/myProducts.routes';
import routineRoutes from './routes/routines.routes';
import progressRoutes from './routes/progress.routes';
import appointmentRoutes from './routes/appointments.routes';
import dashboardRoutes from './routes/dashboard.routes';
import adminRoutes from './routes/admin.routes';
import shopRoutes from './routes/shop.routes';
import assistantRoutes from './routes/assistant.routes';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1); // Render and Vercel sit in front of the app
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigins,
      credentials: true, // allow the login cookie
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.get('/api/health', async (_req, res) => {
    let database = 'down';
    try {
      await pool.query('SELECT 1');
      database = 'up';
    } catch {
      // reported below
    }
    res.status(database === 'up' ? 200 : 503).json({
      success: database === 'up',
      message: database === 'up' ? 'API is running' : 'Database is not reachable',
      data: { api: 'up', database },
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api', referenceRoutes); // skin-types, skin-concerns, ingredients
  app.use('/api/profile', profileRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/categories', categoryRoutes);
  app.use('/api/my-products', myProductRoutes);
  app.use('/api/routines', routineRoutes);
  app.use('/api/progress', progressRoutes);
  app.use('/api/appointments', appointmentRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/assistant', assistantRoutes);
  app.use('/api', shopRoutes); // wishlist, cart, orders, admin/orders

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
