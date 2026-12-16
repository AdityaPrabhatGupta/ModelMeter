import { z } from 'zod';
export const parseWorkloadRequestSchema = z.object({ description: z.string().trim().min(1).max(5000) }).strict();
