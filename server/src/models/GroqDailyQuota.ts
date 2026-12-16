import { Schema, model } from 'mongoose';
const schema = new Schema({ date: { type: String, required: true, unique: true }, requestLimit: { type: Number, required: true }, tokenLimit: { type: Number, required: true }, requests: { type: Number, required: true, default: 0 }, reservedTokens: { type: Number, required: true, default: 0 }, actualTokens: { type: Number, required: true, default: 0 } }, { timestamps: true, versionKey: false });
export const GroqDailyQuota = model('GroqDailyQuota', schema);
