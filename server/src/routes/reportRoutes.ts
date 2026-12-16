import { Router } from 'express';
import { getReport, publicReportImage, publicReportPage, saveReport } from '../controllers/reportController.js';
import { env } from '../config/env.js';
import { rateLimit } from '../middleware/rateLimit.js';

export const reportRouter = Router();
reportRouter.post('/reports', rateLimit('report', env.REPORT_RATE_LIMIT_PER_HOUR, 60 * 60_000), saveReport);
reportRouter.get('/reports/:shareId', getReport);
export const publicReportRouter = Router();
publicReportRouter.get('/reports/:shareId/preview.svg', publicReportImage);
publicReportRouter.get('/reports/:shareId', publicReportPage);
