import type { NextFunction, Request, Response } from 'express';

type HttpParserError = Error & { status?: number; statusCode?: number; type?: string };

export function notFoundHandler(request: Request, response: Response): void {
  response.status(404).json({ error: { code: 'NOT_FOUND', message: `Route ${request.method} ${request.path} was not found` } });
}

export function errorHandler(error: HttpParserError, _request: Request, response: Response, _next: NextFunction): void {
  if (error.type === 'entity.parse.failed' || (error instanceof SyntaxError && (error.status === 400 || error.statusCode === 400))) {
    response.status(400).json({ error: { code: 'INVALID_JSON', message: 'Request body must be valid JSON.' } });
    return;
  }

  if (error.type === 'entity.too.large' || error.status === 413 || error.statusCode === 413) {
    response.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request payload exceeds the 1 MB limit.' } });
    return;
  }

  console.error(error);
  response.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } });
}
