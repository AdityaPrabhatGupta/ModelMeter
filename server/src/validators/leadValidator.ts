import { z } from 'zod';
const clean = (value: string) => value.trim().replace(/\s+/g, ' ');
export const leadSchema = z.object({ email: z.string().trim().email().max(254).transform(value => value.toLowerCase()), companyName: z.string().max(120).transform(clean).optional(), role: z.string().max(120).transform(clean).optional(), monthlyLlmSpendBand: z.string().max(64).transform(clean).optional(), reportShareId: z.string().regex(/^rpt_[A-Za-z0-9_-]{24,80}$/).optional() }).strict();
