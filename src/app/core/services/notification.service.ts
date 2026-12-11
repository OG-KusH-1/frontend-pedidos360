import { Injectable } from '@angular/core';
import { httpErrorMessage } from '../../shared/utils/http-error';

export type NotificationType = 'info' | 'error';

/** Mensajes globales (banner) compartidos entre las pestanas del dashboard. */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  message = '';
  type: NotificationType = 'info';

  info(message: string): void {
    this.type = 'info';
    this.message = message;
  }

  error(prefix: string, err?: unknown): void {
    this.type = 'error';
    this.message = err === undefined ? prefix : `${prefix}: ${httpErrorMessage(err)}`;
  }

  clear(): void {
    this.message = '';
  }
}
