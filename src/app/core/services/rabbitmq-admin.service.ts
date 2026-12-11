import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  BindingCreateRequest, BindingInfo, ExchangeCreateRequest, ExchangeInfo, QueueInfo, SimulateDlqRequest,
} from '../models';

/** Cliente del Admin REST de RabbitMQ expuesto por el BFF (/admin/rabbitmq). */
@Injectable({ providedIn: 'root' })
export class RabbitmqAdminService {
  private readonly baseUrl = `${environment.apiConfig.uri}/admin/rabbitmq`;

  constructor(private http: HttpClient) {}

  // --- Colas ---
  listQueues(): Observable<QueueInfo[]> {
    return this.http.get<QueueInfo[]>(`${this.baseUrl}/queues`);
  }

  createQueue(name: string): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/queues`, { name, durable: true, autoDelete: false });
  }

  purgeQueue(name: string): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/queues/${encodeURIComponent(name)}/purge`, {});
  }

  deleteQueue(name: string): Observable<unknown> {
    return this.http.delete(`${this.baseUrl}/queues/${encodeURIComponent(name)}`);
  }

  simulateDlq(body: SimulateDlqRequest): Observable<{ message?: string; expectedDlq?: string }> {
    return this.http.post<{ message?: string; expectedDlq?: string }>(`${this.baseUrl}/simulate-dlq`, body);
  }

  // --- Exchanges ---
  listExchanges(): Observable<ExchangeInfo[]> {
    return this.http.get<ExchangeInfo[]>(`${this.baseUrl}/exchanges`);
  }

  createExchange(body: ExchangeCreateRequest): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/exchanges`, body);
  }

  deleteExchange(name: string): Observable<unknown> {
    return this.http.delete(`${this.baseUrl}/exchanges/${encodeURIComponent(name)}`);
  }

  // --- Bindings ---
  listBindings(): Observable<BindingInfo[]> {
    return this.http.get<BindingInfo[]>(`${this.baseUrl}/bindings`);
  }

  createBinding(body: BindingCreateRequest): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/bindings`, body);
  }

  deleteBinding(exchange: string, queue: string, routingKey: string): Observable<unknown> {
    const params = new HttpParams().set('exchange', exchange).set('queue', queue).set('routingKey', routingKey);
    return this.http.delete(`${this.baseUrl}/bindings`, { params });
  }
}
