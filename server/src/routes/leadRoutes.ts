import { Router } from 'express';
import { env } from '../config/env.js';
import { createLead } from '../controllers/leadController.js';
import { rateLimit } from '../middleware/rateLimit.js';
export const leadRouter = Router();
leadRouter.post('/leads', rateLimit('lead', env.LEAD_RATE_LIMIT_PER_HOUR, 60 * 60_000), createLead);
