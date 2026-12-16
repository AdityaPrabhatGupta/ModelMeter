import type { Request, Response } from 'express';
import { analyzeWorkloads } from '../services/costEngine/index.js';
import { analyzeCostSchema } from '../validators/costValidator.js';
export function analyzeCost(request: Request, response: Response): void { const parsed = analyzeCostSchema.safeParse(request.body); if (!parsed.success) { response.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid cost-analysis request.', details: parsed.error.flatten() } }); return; } response.status(200).json(analyzeWorkloads(parsed.data.workloads, { routingEasyTrafficShare: parsed.data.routingEasyTrafficShare })); }
