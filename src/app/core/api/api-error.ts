import { HttpErrorResponse } from '@angular/common/http';

export interface ApiError {
  status: number;
  message: string;
  validationErrors: Record<string, string[]>;
}

export function normalizeApiError(error: unknown): ApiError {
  if (!(error instanceof HttpErrorResponse)) return { status: 0, message: 'An unexpected error occurred.', validationErrors: {} };
  const messages: Record<number, string> = { 0: 'Unable to reach the server.', 400: 'Please check your input.', 401: 'Authentication is required.', 403: 'Access is forbidden.', 404: 'The requested resource was not found.', 409: 'The request conflicts with the current state.', 413: 'The request is too large.', 415: 'The media type is not supported.', 429: 'Too many requests. Please try again later.', 500: 'The server encountered an error.', 502: 'A service provider encountered an error.', 503: 'The service is unavailable.', 504: 'A service provider timed out.' };
  const validationErrors: Record<string, string[]> = {};
  const errors: unknown = error.status === 400 && error.error && typeof error.error === 'object' ? error.error.errors : null;
  if (errors && typeof errors === 'object' && !Array.isArray(errors)) {
    for (const [key, value] of Object.entries(errors)) {
      if (Array.isArray(value) && value.every(item => typeof item === 'string')) validationErrors[key] = value;
    }
  }
  return { status: error.status, message: messages[error.status] ?? 'The request failed.', validationErrors };
}
