import express, { type Request, type Response, type NextFunction } from 'express';
import authRoutes from './routes/authRoutes.ts';
import subjectRoutes from './routes/subjectRoutes.ts';
import taskRoutes from './routes/taskRoutes.ts';
import { dbStore } from './config/db.ts';

export function createApiApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', async (_req: Request, res: Response) => {
    const storageMode = await dbStore.getStorageMode();
    res.status(200).json({ ok: true, storageMode });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/subjects', subjectRoutes);
  app.use('/api/tasks', taskRoutes);

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled Express error:', err);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  return app;
}
