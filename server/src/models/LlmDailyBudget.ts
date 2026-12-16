import { Schema, model } from 'mongoose';
const schema = new Schema({ date: { type: String, required: true, unique: true }, limitUsd: { type: Number, required: true }, reservedUsd: { type: Number, required: true, default: 0 }, actualUsd: { type: Number, required: true, default: 0 } }, { timestamps: true, versionKey: false });
export const LlmDailyBudget = model('LlmDailyBudget', schema);
