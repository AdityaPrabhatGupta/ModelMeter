import { Router } from 'express';
import { parseWorkload } from '../controllers/aiIntakeController.js';
import { env } from '../config/env.js';
import { rateLimit } from '../middleware/rateLimit.js';
export const aiIntakeRouter = Router();
aiIntakeRouter.post('/ai/parse-workload', rateLimit('ai-intake', env.AI_INTAKE_RATE_LIMIT_PER_MINUTE, 60_000), parseWorkload);
