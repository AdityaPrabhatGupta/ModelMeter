import type { NextFunction, Request, Response } from 'express';
export function notFoundHandler(request: Request, response: Response): void { response.status(404).json({ error: { code: 'NOT_FOUND', message: `Route ${request.method} ${request.path} was not found` } }); }
export function errorHandler(error: Error, _request: Request, response: Response, _next: NextFunction): void { console.error(error); response.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } }); }
