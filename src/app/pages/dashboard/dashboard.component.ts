// ============================================================
// DASHBOARD COMPONENT - Vista protegida por JWT
// Incluye el visor de claims del token para demostracion.
// ============================================================
import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { AuthService, AuthUser } from '../../auth/auth.service';
import { TokenInfoComponent } from '../../shared/components/token-info/token-info.component';
import { environment } from '../../../environments/environment';

interface Order {
  id: number;
  estado: string;
  descripcion: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, TokenInfoComponent],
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
          <span>↩</span> Cerrar sesion
        </button>
      </div>

      <!-- Visor de JWT Claims (componente dedicado) -->
      <app-token-info></app-token-info>

      <!-- Tabla de pedidos -->
      <div class="section">
        <div class="section-header">
          <h3>Pedidos desde Oracle DB</h3>
          <button class="btn-refresh" (click)="loadOrders()" [disabled]="isLoading">
            {{ isLoading ? 'Cargando...' : '↻ Actualizar' }}
          </button>
        </div>

        <!-- Error -->
        <div class="alert-error" *ngIf="errorMessage">
          <strong>⚠ Error:</strong> {{ errorMessage }}
        </div>

        <!-- Loading skeleton -->
        <div class="skeleton-wrapper" *ngIf="isLoading">
          <div class="skeleton-row" *ngFor="let i of [1,2,3]"></div>
        </div>

        <!-- Tabla -->
        <div class="table-wrapper" *ngIf="!isLoading && orders.length > 0">
          <table class="orders-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Descripcion</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let o of orders">
                <td class="col-id">#{{ o.id }}</td>
                <td>{{ o.descripcion }}</td>
                <td>
                  <span class="badge" [ngClass]="getBadgeClass(o.estado)">
                    {{ o.estado }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Vacio -->
        <div class="empty-state" *ngIf="!isLoading && orders.length === 0 && !errorMessage">
          <span>📭</span>
          <p>No hay pedidos disponibles.</p>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .dashboard { max-width: 960px; margin: 0 auto; padding: 24px 16px; }

    /* Bienvenida */
    .welcome-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      background: linear-gradient(135deg, #0f0c29, #302b63);
      color: white;
      border-radius: 12px;
      padding: 20px 24px;
      margin-bottom: 20px;
    }
    .welcome-banner h2 { margin: 0; font-size: 1.4rem; font-weight: 700; }
    .welcome-sub { margin: 6px 0 0; display: flex; gap: 10px; flex-wrap: wrap; }
    .email-badge {
      background: rgba(255,255,255,0.15);
      padding: 3px 10px;
      border-radius: 20px;
      font-size: 0.82rem;
    }
    .tenant-badge {
      background: rgba(255,193,7,0.2);
      color: #ffd54f;
      padding: 3px 10px;
      border-radius: 20px;
      font-size: 0.82rem;
    }
    .btn-logout {
      display: flex;
      align-items: center;
      gap: 6px;
      background: rgba(255,255,255,0.12);
      color: white;
      border: 1px solid rgba(255,255,255,0.25);
      padding: 8px 16px;
      border-radius: 8px;
      cursor: pointer;
      font-size: 0.88rem;
      transition: background 0.2s;
    }
    .btn-logout:hover { background: rgba(255,255,255,0.22); }

    /* Section */
    .section {
      background: white;
      border-radius: 12px;
      border: 1px solid #e5e7eb;
      overflow: hidden;
    }
    .section-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 16px 20px;
      border-bottom: 1px solid #f3f4f6;
    }
    .section-header h3 { margin: 0; font-size: 1rem; color: #111827; }

    .btn-refresh {
      background: #f3f4f6;
      border: 1px solid #e5e7eb;
      color: #374151;
      padding: 7px 14px;
      border-radius: 8px;
      cursor: pointer;
      font-size: 0.85rem;
      transition: background 0.2s;
    }
    .btn-refresh:hover:not(:disabled) { background: #e5e7eb; }
    .btn-refresh:disabled { opacity: 0.5; cursor: not-allowed; }

    /* Error */
    .alert-error {
      margin: 16px 20px;
      padding: 12px 16px;
      background: #fef2f2;
      border: 1px solid #fecaca;
      border-radius: 8px;
      color: #991b1b;
      font-size: 0.875rem;
    }

    /* Skeleton */
    .skeleton-wrapper { padding: 16px 20px; display: flex; flex-direction: column; gap: 10px; }
    .skeleton-row {
      height: 40px;
      background: linear-gradient(90deg, #f3f4f6 25%, #e5e7eb 50%, #f3f4f6 75%);
      background-size: 200% 100%;
      border-radius: 6px;
      animation: shimmer 1.2s infinite;
    }
    @keyframes shimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }

    /* Tabla */
    .table-wrapper { overflow-x: auto; }
    .orders-table { width: 100%; border-collapse: collapse; }
    .orders-table th {
      text-align: left;
      padding: 12px 20px;
      font-size: 0.78rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #6b7280;
      background: #f9fafb;
      border-bottom: 1px solid #e5e7eb;
    }
    .orders-table td {
      padding: 14px 20px;
      font-size: 0.9rem;
      color: #374151;
      border-bottom: 1px solid #f3f4f6;
    }
    .orders-table tr:last-child td { border-bottom: none; }
    .orders-table tr:hover td { background: #f9fafb; }
    .col-id { font-weight: 600; color: #6b7280; width: 60px; }

    /* Badges de estado */
    .badge { padding: 4px 12px; border-radius: 20px; font-size: 0.78rem; font-weight: 600; }
    .badge-pendiente  { background: #fef3c7; color: #92400e; }
    .badge-en_proceso { background: #dbeafe; color: #1e40af; }
    .badge-completado { background: #d1fae5; color: #065f46; }
    .badge-cancelado  { background: #fee2e2; color: #991b1b; }
    .badge-default    { background: #f3f4f6; color: #374151; }

    /* Empty */
    .empty-state { text-align: center; padding: 48px 20px; color: #9ca3af; }
    .empty-state span { font-size: 2.5rem; display: block; margin-bottom: 12px; }
  `],
})
export class DashboardComponent implements OnInit, OnDestroy {
  orders: Order[]  = [];
  isLoading        = false;
  errorMessage     = '';
  user: AuthUser | null = null;

  private destroy$ = new Subject<void>();

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    // Suscribirse al usuario actual del AuthService
    this.authService.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(user => (this.user = user));

    this.loadOrders();
  }

  loadOrders(): void {
    this.isLoading    = true;
    this.errorMessage = '';

    this.http.get<Order[]>(`${environment.apiConfig.uri}/orders`).subscribe({
      next: data => {
        this.orders    = data;
        this.isLoading = false;
      },
      error: err => {
        // Los errores 401/403 ya son manejados por el AuthInterceptor
        this.errorMessage = err.message ?? `Error ${err.status}`;
        this.isLoading    = false;
      },
    });
  }

  logout(): void {
    this.authService.logout();
  }

  getBadgeClass(estado: string): string {
    const map: Record<string, string> = {
      PENDIENTE:   'badge badge-pendiente',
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
