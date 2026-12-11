import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Order, OrderUpdateRequest } from '../models';
import { NotificationService } from './notification.service';

/** Acceso HTTP a /orders + estado compartido (lista de pedidos). */
@Injectable({ providedIn: 'root' })
export class OrdersService {
  private readonly baseUrl = `${environment.apiConfig.uri}/orders`;

  orders: Order[] = [];
  isLoading = false;
  error = '';

  constructor(private http: HttpClient, private notifications: NotificationService) {}

  /** Carga la lista y actualiza el estado compartido. */
  load(): void {
    this.isLoading = true;
    this.error = '';
    this.http.get<Order[]>(this.baseUrl).subscribe({
      next: data => { this.orders = data; this.isLoading = false; },
      error: err => { this.error = err.message ?? `Error ${err.status}`; this.isLoading = false; },
    });
  }

  create(descripcion: string): Observable<Order> {
    return this.http.post<Order>(this.baseUrl, { descripcion }).pipe(
      tap(created => this.orders.unshift(created))
    );
  }

  accept(orderId: number): Observable<unknown> {
    return this.http.patch(`${this.baseUrl}/${orderId}/status`, { estado: 'ACEPTADO' });
  }

  /** Acepta el pedido (dispara tareas a RabbitMQ) y notifica el resultado. */
  acceptAndNotify(orderId: number): void {
    this.accept(orderId).subscribe({
      next: () => {
        this.notifications.info(`¡Pedido #${orderId} ACEPTADO! Tareas asíncronas emitidas a RabbitMQ (Email, Cocina, Factura).`);
        this.load();
      },
      error: err => this.notifications.error('Error al aceptar pedido', err),
    });
  }

  /** PUT /orders/{id} body {descripcion, estado} */
  update(orderId: number, body: OrderUpdateRequest): Observable<Order> {
    return this.http.put<Order>(`${this.baseUrl}/${orderId}`, body);
  }

  /** DELETE /orders/{id} -> 204 */
  remove(orderId: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${orderId}`);
  }

  countActive(): number {
    return this.orders.filter(o => o.estado !== 'COMPLETADO' && o.estado !== 'CANCELADO').length;
  }

  countByStatus(status: string): number {
    return this.orders.filter(o => o.estado?.toUpperCase() === status).length;
  }
}
