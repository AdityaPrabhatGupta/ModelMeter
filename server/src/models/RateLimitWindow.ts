import { Schema, model } from 'mongoose';
const schema = new Schema({ key: { type: String, required: true }, windowStart: { type: Date, required: true }, count: { type: Number, required: true, min: 0 }, expiresAt: { type: Date, required: true } }, { versionKey: false });
schema.index({ key: 1, windowStart: 1 }, { unique: true });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const RateLimitWindow = model('RateLimitWindow', schema);
