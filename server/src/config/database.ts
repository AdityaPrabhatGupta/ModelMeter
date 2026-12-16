import mongoose from 'mongoose';
import { env } from './env.js';
import { llmBudgetService } from '../services/llmBudgetService.js';
let isShutdownHookRegistered = false;
export const databaseStatus = (): 'connected' | 'connecting' | 'disconnected' => { const states: Record<number, 'connected' | 'connecting' | 'disconnected'> = { 1: 'connected', 2: 'connecting' }; return states[mongoose.connection.readyState] ?? 'disconnected'; };
export async function connectDatabase(): Promise<void> { if (!env.MONGODB_URI) { console.warn('MONGODB_URI is not configured; starting API without database connectivity.'); return; } if (mongoose.connection.readyState === 1) return; await mongoose.connect(env.MONGODB_URI); await llmBudgetService.recover(); if (!isShutdownHookRegistered) { const close = async () => { await mongoose.connection.close(); }; process.once('SIGINT', close); process.once('SIGTERM', close); isShutdownHookRegistered = true; } }
mongoose.connection.on('error', error => console.error('MongoDB connection error:', error.message));
