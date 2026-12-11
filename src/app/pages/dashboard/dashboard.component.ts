import { Component, OnDestroy, OnInit, ViewEncapsulation } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { AuthService, AuthUser } from '../../auth/auth.service';
import { ComandaService } from '../../core/services/comanda.service';
import { NotificationService } from '../../core/services/notification.service';
import { OrdersService } from '../../core/services/orders.service';
import { ProductsService } from '../../core/services/products.service';
import { CatalogTabComponent } from './tabs/catalog/catalog.component';
import { JwtAuditTabComponent } from './tabs/jwt-audit/jwt-audit.component';
import { KafkaConsoleTabComponent } from './tabs/kafka-console/kafka-console.component';
import { KpisTabComponent } from './tabs/kpis/kpis.component';
import { OrdersTabComponent } from './tabs/orders/orders.component';
import { RabbitmqConsoleTabComponent } from './tabs/rabbitmq-console/rabbitmq-console.component';

export type DashboardTab = 'metrics' | 'orders' | 'products' | 'rabbitmq' | 'kafka' | 'security';

/**
 * Shell del dashboard: cabecera, navegacion por pestanas y banner de notificaciones.
 * Cada pestana es un componente independiente (pages/dashboard/tabs/*).
 * Los estilos compartidos (botones, tablas, badges, formularios) viven en
 * dashboard.component.scss con ViewEncapsulation.None para que los hijos los reutilicen.
 */
@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    KpisTabComponent,
    OrdersTabComponent,
    CatalogTabComponent,
    RabbitmqConsoleTabComponent,
    KafkaConsoleTabComponent,
    JwtAuditTabComponent,
  ],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss'],
  encapsulation: ViewEncapsulation.None,
})
export class DashboardComponent implements OnInit, OnDestroy {
  activeTab: DashboardTab = 'orders';
  user: AuthUser | null = null;
  private destroy$ = new Subject<void>();

  constructor(
    private authService: AuthService,
    public ordersSvc: OrdersService,
    public productsSvc: ProductsService,
    public comanda: ComandaService,
    public notifications: NotificationService
  ) {}

  ngOnInit(): void {
    this.authService.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(user => (this.user = user));

    this.ordersSvc.load();
    this.productsSvc.load();
  }

  logout(): void {
    this.authService.logout();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
