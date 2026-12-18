import cors from 'cors';
import express from 'express';
import { env, normalizeOrigin } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { requestLogger } from './middleware/requestLogger.js';
import { healthRouter } from './routes/healthRoutes.js';
import { costRouter } from './routes/costRoutes.js';
import { aiIntakeRouter } from './routes/aiIntakeRoutes.js';
import { publicReportRouter, reportRouter } from './routes/reportRoutes.js';
import { leadRouter } from './routes/leadRoutes.js';
import { securityHeaders } from './middleware/securityHeaders.js';

/**
 * Builds the Express application with normalized single-origin CORS and API routes.
 */
export function createApp(clientOrigin: string = env.CLIENT_URL): express.Express {
  const instance = express();
  instance.disable('x-powered-by');
  instance.use(cors({ origin: normalizeOrigin(clientOrigin) }));
  instance.set('trust proxy', 1);
  instance.use(securityHeaders);
  instance.use(express.json({ limit: '1mb' }));
  instance.use(requestLogger);
  instance.use('/api', healthRouter);
  instance.use('/api', costRouter);
  instance.use('/api', aiIntakeRouter);
  instance.use('/api', reportRouter);
  instance.use('/api', leadRouter);
  instance.use(publicReportRouter);
  instance.use(notFoundHandler);
  instance.use(errorHandler);
  return instance;
}

export const app = createApp();
