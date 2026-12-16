import { Router } from 'express';
import { analyzeCost } from '../controllers/costController.js';
export const costRouter = Router();
costRouter.post('/cost/analyze', analyzeCost);
