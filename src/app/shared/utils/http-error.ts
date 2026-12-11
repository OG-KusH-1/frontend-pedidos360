import { HttpErrorResponse } from '@angular/common/http';

/** Extrae un mensaje legible de un error HTTP (o del Error del interceptor). */
export function httpErrorMessage(err: unknown, fallback = 'Error inesperado'): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error;
    if (body && typeof body === 'object') {
      return body.message || body.error || err.message || `Error ${err.status}`;
    }
    if (typeof body === 'string' && body.trim()) return body;
    return err.message || `Error ${err.status}`;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}
