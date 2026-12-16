import type { NextFunction, Request, Response } from 'express';
export function requestLogger(request: Request, response: Response, next: NextFunction): void { const start = performance.now(); response.on('finish', () => console.info(`${request.method} ${request.originalUrl} ${response.statusCode} ${(performance.now() - start).toFixed(1)}ms`)); next(); }
