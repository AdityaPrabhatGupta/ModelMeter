import { Schema, model } from 'mongoose';
const schema = new Schema({ reservationId: { type: String, required: true, unique: true }, date: { type: String, required: true, index: true }, reservedTokens: { type: Number, required: true }, state: { type: String, required: true, enum: ['pending', 'settled', 'released'], index: true }, expiresAt: { type: Date, required: true, index: true }, actualTokens: { type: Number } }, { timestamps: true, versionKey: false });
export const GroqQuotaReservation = model('GroqQuotaReservation', schema);
