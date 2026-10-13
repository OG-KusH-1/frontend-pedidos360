import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { AuthService, AuthUser } from '../../auth/auth.service';
import { environment } from '../../../environments/environment';
import { TokenInfoComponent } from '../../shared/components/token-info/token-info.component';

export interface Order {
  id: number;
  descripcion: string;
  estado: string;
  fechaCreacion?: string;
}

export interface Product {
  id: number;
  nombre: string;
  descripcion: string;
  precio: number;
  stock: number;
  categoria: string;
  estado: string;
}

export interface QueueInfo {
  name: string;
  messageCount: number;
  consumerCount: number;
  status: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, TokenInfoComponent],
  template: `
    <div class="dashboard">

      <!-- Bienvenida -->
      <div class="welcome-banner">
        <div class="welcome-text">
          <h2>Bienvenido, {{ user?.name ?? 'Usuario' }}</h2>
          <p class="welcome-sub">
            <span class="email-badge">{{ user?.username }}</span>
            <span class="tenant-badge" *ngIf="user?.roles?.length">
              Roles: {{ user?.roles?.join(', ') }}
            </span>
          </p>
        </div>
        <button class="btn-logout" (click)="logout()">
          Cerrar sesión
        </button>
      </div>

      <!-- Visor de JWT Claims -->
      <app-token-info></app-token-info>

      <!-- SECCIÓN RABBITMQ (EVALUACIÓN PARCIAL N° 2 / 3) -->
      <div class="section mq-section">
        <div class="section-header">
          <div>
            <h3>🐰 RabbitMQ: Panel de Colas, Tareas Asíncronas & DLQ</h3>
            <small style="color: #6b7280;">Microservicio Administrador REST + Consumidores con Manual ACK</small>
          </div>
          <div class="action-buttons">
            <button class="btn-refresh" (click)="loadQueues()" [disabled]="isLoadingQueues">
              {{ isLoadingQueues ? 'Cargando...' : 'Actualizar Colas' }}
            </button>
          </div>
        </div>

        <div class="alert-info" *ngIf="mqNotification">
          {{ mqNotification }}
        </div>
        <div class="alert-error" *ngIf="errorQueues">
          <strong>Error:</strong> {{ errorQueues }}
        </div>

        <!-- Tabla de colas del clúster -->
        <div class="table-wrapper" *ngIf="queues.length > 0">
          <table class="data-table">
            <thead>
              <tr>
                <th>Cola</th>
                <th>Mensajes</th>
                <th>Consumidores</th>
                <th>Tipo</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let q of queues">
                <td class="col-id"><strong>{{ q.name }}</strong></td>
                <td>
                  <span class="badge" [ngClass]="q.messageCount > 0 ? 'badge-pendiente' : 'badge-completado'">
                    {{ q.messageCount }} msgs
                  </span>
                </td>
                <td>{{ q.consumerCount }} activos</td>
                <td>
                  <span class="badge" [ngClass]="q.name.includes('.dlq') ? 'badge-cancelado' : 'badge-en_proceso'">
                    {{ q.name.includes('.dlq') ? 'DEAD LETTER QUEUE' : 'COLA DE TRABAJO' }}
                  </span>
                </td>
                <td>
                  <button class="btn-action btn-sm" (click)="purgeQueue(q.name)">Purgar</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Acciones en vivo para la defensa -->
        <div class="demo-box">
          <h4>🧪 Demostración en Vivo para la Defensa:</h4>
          <div class="demo-controls">
            <div class="control-group">
              <label>Simular Fallo y Desvío a DLQ:</label>
              <select [(ngModel)]="selectedDlqTask" class="input-select">
                <option value="email">Email Notification (q.cmd.email -> .dlq)</option>
                <option value="kitchen">Kitchen Ticket (q.cmd.kitchen -> .dlq)</option>
                <option value="invoice">Invoice Generation (q.cmd.invoice -> .dlq)</option>
              </select>
              <button class="btn-danger" (click)="triggerSimulatedFailure()" [disabled]="isSendingDlq">
                {{ isSendingDlq ? 'Enviando...' : 'Disparar Fallo hacia DLQ' }}
              </button>
            </div>

            <div class="control-group">
              <label>Crear Nueva Cola Dinámica (Admin REST):</label>
              <input type="text" [(ngModel)]="newQueueName" placeholder="ej: q.cmd.despacho" class="input-text" />
              <button class="btn-primary" (click)="createCustomQueue()" [disabled]="!newQueueName.trim()">
                Crear Cola
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="grid-layout">
        <!-- SECCIÓN: PEDIDOS -->
        <div class="section">
          <div class="section-header">
            <h3>Pedidos (BFF - p.8080)</h3>
            <button class="btn-refresh" (click)="loadOrders()" [disabled]="isLoadingOrders">
              {{ isLoadingOrders ? 'Cargando...' : 'Actualizar' }}
            </button>
          </div>

          <div class="alert-error" *ngIf="errorOrders">
            <strong>Error:</strong> {{ errorOrders }}
          </div>
          <div class="skeleton-wrapper" *ngIf="isLoadingOrders">
            <div class="skeleton-row" *ngFor="let i of [1,2,3]"></div>
          </div>
          <div class="table-wrapper" *ngIf="!isLoadingOrders && orders.length > 0">
            <table class="data-table">
              <thead><tr><th>ID</th><th>Descripción</th><th>Estado</th><th>Acción RabbitMQ</th></tr></thead>
              <tbody>
                <tr *ngFor="let o of orders">
                  <td class="col-id">#{{ o.id }}</td>
                  <td>{{ o.descripcion }}</td>
                  <td><span class="badge" [ngClass]="getOrderBadge(o.estado)">{{ o.estado }}</span></td>
                  <td>
                    <button class="btn-action btn-sm"
                            *ngIf="o.estado === 'CREADO' || o.estado === 'PENDIENTE'"
                            (click)="acceptOrder(o.id)">
                      Aceptar (Emitir Tareas)
                    </button>
                    <span *ngIf="o.estado === 'ACEPTADO'" style="font-size: 0.8rem; color: #059669;">
                      ✓ Tareas emitidas
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="empty-state" *ngIf="!isLoadingOrders && orders.length === 0 && !errorOrders">
            <p>No hay pedidos disponibles.</p>
          </div>
        </div>

        <!-- SECCIÓN: PRODUCTOS -->
        <div class="section">
          <div class="section-header">
            <h3>Productos (MS - p.8081)</h3>
            <button class="btn-refresh" (click)="loadProducts()" [disabled]="isLoadingProducts">
              {{ isLoadingProducts ? 'Cargando...' : 'Actualizar' }}
            </button>
          </div>

          <div class="alert-error" *ngIf="errorProducts">
            <strong>Error:</strong> {{ errorProducts }}
          </div>
          <div class="skeleton-wrapper" *ngIf="isLoadingProducts">
            <div class="skeleton-row" *ngFor="let i of [1,2,3,4]"></div>
          </div>
          <div class="table-wrapper" *ngIf="!isLoadingProducts && products.length > 0">
            <table class="data-table">
              <thead><tr><th>ID</th><th>Nombre</th><th>Stock</th><th>Precio</th></tr></thead>
              <tbody>
                <tr *ngFor="let p of products">
                  <td class="col-id">#{{ p.id }}</td>
                  <td>{{ p.nombre }} <br><small style="color:#6b7280">{{p.categoria}}</small></td>
                  <td><span class="badge" [ngClass]="p.stock > 0 ? 'badge-completado' : 'badge-cancelado'">{{ p.stock }} un.</span></td>
                  <td>$ {{ p.precio }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="empty-state" *ngIf="!isLoadingProducts && products.length === 0 && !errorProducts">
            <p>No hay productos disponibles.</p>
          </div>
        </div>
      </div>

    </div>
  `,
  styles: [`
    .dashboard { max-width: 1100px; margin: 0 auto; padding: 24px 16px; }
    .grid-layout { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 20px; }
    @media (max-width: 800px) { .grid-layout { grid-template-columns: 1fr; } }

    .welcome-banner {
      display: flex; align-items: center; justify-content: space-between;
      background: linear-gradient(135deg, #0f0c29, #302b63);
      color: white; border-radius: 12px; padding: 20px 24px; margin-bottom: 20px;
    }
    .welcome-banner h2 { margin: 0; font-size: 1.4rem; font-weight: 700; }
    .welcome-sub { margin: 6px 0 0; display: flex; gap: 10px; flex-wrap: wrap; }
    .email-badge { background: rgba(255,255,255,0.15); padding: 3px 10px; border-radius: 20px; font-size: 0.82rem; }
    .tenant-badge { background: rgba(255,193,7,0.2); color: #ffd54f; padding: 3px 10px; border-radius: 20px; font-size: 0.82rem; }
    .btn-logout { background: rgba(255,255,255,0.12); color: white; border: 1px solid rgba(255,255,255,0.25); padding: 8px 16px; border-radius: 8px; cursor: pointer; font-size: 0.88rem; transition: background 0.2s; }
    .btn-logout:hover { background: rgba(255,255,255,0.22); }

    .section { background: white; border-radius: 12px; border: 1px solid #e5e7eb; overflow: hidden; display: flex; flex-direction: column; margin-top: 20px;}
    .mq-section { border-left: 4px solid #f97316; }
    .section-header { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid #f3f4f6; }
    .section-header h3 { margin: 0; font-size: 1rem; color: #111827; }
    .btn-refresh { background: #f3f4f6; border: 1px solid #e5e7eb; color: #374151; padding: 7px 14px; border-radius: 8px; cursor: pointer; font-size: 0.85rem; }
    .btn-refresh:hover:not(:disabled) { background: #e5e7eb; }
    .btn-refresh:disabled { opacity: 0.5; cursor: not-allowed; }

    .alert-error { margin: 16px 20px; padding: 12px 16px; background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; border-radius: 8px; font-size: 0.875rem; }
    .alert-info { margin: 16px 20px; padding: 12px 16px; background: #eff6ff; border: 1px solid #bfdbfe; color: #1e40af; border-radius: 8px; font-size: 0.875rem; }
    .skeleton-wrapper { padding: 16px 20px; display: flex; flex-direction: column; gap: 10px; }
    .skeleton-row { height: 40px; background: linear-gradient(90deg, #f3f4f6 25%, #e5e7eb 50%, #f3f4f6 75%); background-size: 200% 100%; border-radius: 6px; animation: shimmer 1.2s infinite; }
    @keyframes shimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }

    .table-wrapper { overflow-x: auto; flex: 1; }
    .data-table { width: 100%; border-collapse: collapse; }
    .data-table th { text-align: left; padding: 12px 20px; font-size: 0.78rem; font-weight: 600; text-transform: uppercase; color: #6b7280; background: #f9fafb; border-bottom: 1px solid #e5e7eb; }
    .data-table td { padding: 14px 20px; font-size: 0.9rem; color: #374151; border-bottom: 1px solid #f3f4f6; }
    .data-table tr:hover td { background: #f9fafb; }
    .col-id { font-weight: 600; color: #6b7280; }

    .badge { padding: 4px 12px; border-radius: 20px; font-size: 0.78rem; font-weight: 600; }
    .badge-pendiente  { background: #fef3c7; color: #92400e; }
    .badge-en_proceso { background: #dbeafe; color: #1e40af; }
    .badge-completado { background: #d1fae5; color: #065f46; }
    .badge-cancelado  { background: #fee2e2; color: #991b1b; }
    .badge-default    { background: #f3f4f6; color: #374151; }

    .btn-action { background: #4f46e5; color: white; border: none; padding: 6px 12px; border-radius: 6px; cursor: pointer; font-size: 0.8rem; font-weight: 500; }
    .btn-action:hover { background: #4338ca; }
    .btn-danger { background: #dc2626; color: white; border: none; padding: 8px 14px; border-radius: 6px; cursor: pointer; font-size: 0.85rem; font-weight: 500; }
    .btn-danger:hover { background: #b91c1c; }
    .btn-primary { background: #0284c7; color: white; border: none; padding: 8px 14px; border-radius: 6px; cursor: pointer; font-size: 0.85rem; font-weight: 500; }
    .btn-primary:hover { background: #0369a1; }
    .btn-sm { padding: 4px 8px; font-size: 0.75rem; }

    .demo-box { background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 16px 20px; }
    .demo-box h4 { margin: 0 0 12px 0; font-size: 0.92rem; color: #334155; }
    .demo-controls { display: flex; gap: 24px; flex-wrap: wrap; }
    .control-group { display: flex; flex-direction: column; gap: 6px; flex: 1; min-width: 280px; }
    .control-group label { font-size: 0.8rem; font-weight: 600; color: #475569; }
    .input-select, .input-text { padding: 7px 10px; border-radius: 6px; border: 1px solid #cbd5e1; font-size: 0.85rem; }

    .empty-state { text-align: center; padding: 48px 20px; color: #9ca3af; }
  `]
})
export class DashboardComponent implements OnInit, OnDestroy {
  orders: Order[] = [];
  products: Product[] = [];
  queues: QueueInfo[] = [];

  isLoadingOrders = false;
  errorOrders = '';

  isLoadingProducts = false;
  errorProducts = '';

  isLoadingQueues = false;
  errorQueues = '';
  mqNotification = '';

  selectedDlqTask = 'email';
  isSendingDlq = false;
  newQueueName = '';

  user: AuthUser | null = null;
  private destroy$ = new Subject<void>();

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.authService.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(user => (this.user = user));

    this.loadOrders();
    this.loadProducts();
    this.loadQueues();
  }

  loadOrders(): void {
    this.isLoadingOrders = true;
    this.errorOrders = '';
    this.http.get<Order[]>(`${environment.apiConfig.uri}/orders`).subscribe({
      next: data => { this.orders = data; this.isLoadingOrders = false; },
      error: err => { this.errorOrders = err.message ?? `Error ${err.status}`; this.isLoadingOrders = false; },
    });
  }

  loadProducts(): void {
    this.isLoadingProducts = true;
    this.errorProducts = '';
    this.http.get<Product[]>(`${environment.apiConfig.uri}/productos`).subscribe({
      next: data => { this.products = data; this.isLoadingProducts = false; },
      error: err => { this.errorProducts = err.message ?? `Error ${err.status}`; this.isLoadingProducts = false; },
    });
  }

  loadQueues(): void {
    this.isLoadingQueues = true;
    this.errorQueues = '';
    this.http.get<QueueInfo[]>(`${environment.apiConfig.uri}/admin/rabbitmq/queues`).subscribe({
      next: data => { this.queues = data; this.isLoadingQueues = false; },
      error: err => { this.errorQueues = err.message ?? `Error ${err.status}`; this.isLoadingQueues = false; },
    });
  }

  acceptOrder(orderId: number): void {
    this.http.patch(`${environment.apiConfig.uri}/orders/${orderId}/status`, { estado: 'ACEPTADO' }).subscribe({
      next: () => {
        this.mqNotification = `¡Pedido #${orderId} ACEPTADO! Tareas enviadas a RabbitMQ (Email, Cocina, Factura).`;
        this.loadOrders();
        setTimeout(() => this.loadQueues(), 1000);
      },
      error: err => {
        alert(err.error?.error || 'Error al aceptar pedido');
      }
    });
  }

  triggerSimulatedFailure(): void {
    this.isSendingDlq = true;
    const body = {
      taskType: this.selectedDlqTask,
      orderId: 999,
      reason: 'Fallo forzado desde Frontend para demostración en vivo de Dead Letter Queue'
    };

    this.http.post(`${environment.apiConfig.uri}/admin/rabbitmq/simulate-dlq`, body).subscribe({
      next: (res: any) => {
        this.mqNotification = `Simulación disparada: ${res.message}. El mensaje fue enviado a ${res.expectedDlq}.`;
        this.isSendingDlq = false;
        setTimeout(() => this.loadQueues(), 1200);
      },
      error: err => {
        alert('Error al simular fallo a DLQ: ' + (err.error?.message || err.message));
        this.isSendingDlq = false;
      }
    });
  }

  createCustomQueue(): void {
    if (!this.newQueueName.trim()) return;

    const body = {
      name: this.newQueueName.trim(),
      durable: true,
      autoDelete: false
    };

    this.http.post(`${environment.apiConfig.uri}/admin/rabbitmq/queues`, body).subscribe({
      next: () => {
        this.mqNotification = `Cola '${this.newQueueName}' creada exitosamente vía RabbitAdmin API.`;
        this.newQueueName = '';
        this.loadQueues();
      },
      error: err => {
        alert('Error al crear cola: ' + (err.error?.error || err.message));
      }
    });
  }

  purgeQueue(queueName: string): void {
    this.http.post(`${environment.apiConfig.uri}/admin/rabbitmq/queues/${queueName}/purge`, {}).subscribe({
      next: (res: any) => {
        this.mqNotification = `Cola '${queueName}' purgada. (${res.purgedMessages} mensajes eliminados).`;
        this.loadQueues();
      },
      error: err => alert('Error al purgar cola: ' + err.message)
    });
  }

  logout(): void {
    this.authService.logout();
  }

  getOrderBadge(estado: string): string {
    const map: Record<string, string> = {
      CREADO:      'badge badge-default',
      PENDIENTE:   'badge badge-pendiente',
      ACEPTADO:    'badge badge-en_proceso',
      EN_PROCESO:  'badge badge-en_proceso',
      COMPLETADO:  'badge badge-completado',
      CANCELADO:   'badge badge-cancelado',
    };
    return map[estado?.toUpperCase()] ?? 'badge badge-default';
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}