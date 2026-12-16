import { Schema, model } from 'mongoose';

const reportSchema = new Schema({
  publicId: { type: String, required: true, unique: true, index: true, immutable: true },
  shareId: { type: String, required: true, unique: true, index: true, immutable: true },
  analysisSnapshot: { type: Schema.Types.Mixed, required: true, immutable: true },
  pricingSnapshot: { type: [Schema.Types.Mixed], required: true, immutable: true },
  calculationMetadata: { type: Schema.Types.Mixed, required: true, immutable: true }
}, { timestamps: true, strict: 'throw' });

export const Report = model('Report', reportSchema);
