import { InferSchemaType, Schema, model } from 'mongoose';
const leadSchema = new Schema({ email: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true }, companyName: { type: String, trim: true, maxlength: 120 }, role: { type: String, trim: true, maxlength: 120 }, monthlyLlmSpendBand: { type: String, trim: true, maxlength: 64 }, report: { type: Schema.Types.ObjectId, ref: 'Report', index: true }, confirmationEmailSentAt: { type: Date } }, { timestamps: { createdAt: true, updatedAt: false }, strict: 'throw' });
leadSchema.index({ email: 1, createdAt: -1 });
export type LeadDocument = InferSchemaType<typeof leadSchema>;
export const Lead = model('Lead', leadSchema);
