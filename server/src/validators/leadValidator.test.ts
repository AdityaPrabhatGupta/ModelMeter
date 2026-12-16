import { describe, expect, it } from 'vitest';
import { leadSchema } from './leadValidator.js';
describe('lead validation', () => {
  it('normalizes an email and accepts optional fields', () => { const result = leadSchema.parse({ email: '  ADA@EXAMPLE.COM ', companyName: ' ModelMeter ', role: 'Engineer', monthlyLlmSpendBand: '1k-10k' }); expect(result.email).toBe('ada@example.com'); expect(result.companyName).toBe('ModelMeter'); });
  it('rejects invalid email and unknown input', () => { expect(leadSchema.safeParse({ email: 'not-an-email' }).success).toBe(false); expect(leadSchema.safeParse({ email: 'a@example.com', internal: true }).success).toBe(false); });
});
