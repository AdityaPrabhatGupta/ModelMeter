import { analyzeCostSchema } from './costValidator.js';

export const saveReportSchema = analyzeCostSchema.strict();
export const shareIdSchema = /^rpt_[A-Za-z0-9_-]{24,80}$/;
