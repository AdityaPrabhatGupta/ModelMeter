import type { Request, Response } from 'express';
import { databaseStatus } from '../config/database.js';
export function getHealth(_request: Request, response: Response): void { response.status(200).json({ status: 'ok', service: 'modelmeter-api', timestamp: new Date().toISOString(), database: databaseStatus() }); }
