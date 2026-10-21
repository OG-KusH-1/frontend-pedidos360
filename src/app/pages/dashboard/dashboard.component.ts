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
    <div class="dashboard-container">

      <!-- HEADER DE NEGOCIO -->
      <header class="app-header">
        <div class="brand-area">
          <div class="brand-logo">🍕</div>
          <div>
            <h1 class="brand-title">Pedidos360</h1>
            <p class="brand-tagline">Plataforma de Gestión Gastronómica & Logística Cloud Native</p>
          </div>
        </div>

        <div class="user-profile">
          <div class="user-meta">
            <span class="user-name">{{ user?.name ?? 'Operador del Sistema' }}</span>
            <span class="user-role-badge" *ngIf="user?.roles?.length">
              {{ user?.roles?.join(', ') }}
            </span>
          </div>
          <button class="btn-logout" (click)="logout()" title="Cerrar sesión segura">
            Cerrar Sesión
          </button>
        </div>
      </header>

      <!-- BARRA DE PESTAÑAS (NAVEGACIÓN MODULAR) -->
      <nav class="tabs-nav">
        <button class="tab-btn" [class.active]="activeTab === 'metrics'" (click)="activeTab = 'metrics'">
          📊 Dashboard & KPIs
        </button>
        <button class="tab-btn" [class.active]="activeTab === 'orders'" (click)="activeTab = 'orders'">
          📋 Gestión de Pedidos ({{ orders.length }})
        </button>
        <button class="tab-btn" [class.active]="activeTab === 'products'" (click)="activeTab = 'products'">
          🍔 Catálogo & Menú ({{ products.length }})
        </button>
        <button class="tab-btn tab-btn-highlight" [class.active]="activeTab === 'rabbitmq'" (click)="activeTab = 'rabbitmq'">
          🐰 Consola RabbitMQ & DLQ
        </button>
        <button class="tab-btn" [class.active]="activeTab === 'security'" (click)="activeTab = 'security'">
          🛡️ Auditoría JWT
        </button>
      </nav>

      <!-- NOTIFICACIONES GLOBALES -->
      <div class="toast-alert toast-info" *ngIf="notificationMsg">
        <span>ℹ️ {{ notificationMsg }}</span>
        <button class="toast-close" (click)="notificationMsg = ''">✕</button>
      </div>

      <!-- =================================================================== -->
      <!-- PESTAÑA 1: DASHBOARD & KPIS DE NEGOCIO                               -->
      <!-- =================================================================== -->
      <section *ngIf="activeTab === 'metrics'" class="tab-content animate-fade">
        <div class="section-title">
          <h2>Métricas Operacionales en Tiempo Real</h2>
          <p>Supervisión del flujo gastronómico, inventario y ventas activas.</p>
        </div>

        <!-- TARJETAS DE KPIS -->
        <div class="kpi-grid">
          <div class="kpi-card card-blue">
            <div class="kpi-icon">📦</div>
            <div class="kpi-info">
              <span class="kpi-label">Total Pedidos</span>
              <strong class="kpi-value">{{ orders.length }}</strong>
              <small class="kpi-detail">Histórico en Oracle DB</small>
            </div>
          </div>

          <div class="kpi-card card-amber">
            <div class="kpi-icon">⏳</div>
            <div class="kpi-info">
              <span class="kpi-label">Pedidos en Proceso</span>
              <strong class="kpi-value">{{ countActiveOrders() }}</strong>
              <small class="kpi-detail">Comandas y cocina activas</small>
            </div>
          </div>

          <div class="kpi-card card-green">
            <div class="kpi-icon">🍔</div>
            <div class="kpi-info">
              <span class="kpi-label">Platos & Productos</span>
              <strong class="kpi-value">{{ products.length }}</strong>
              <small class="kpi-detail">Disponibles en el menú</small>
            </div>
          </div>

          <div class="kpi-card card-purple">
            <div class="kpi-icon">💰</div>
            <div class="kpi-info">
              <span class="kpi-label">Inventario Valorado</span>
              <strong class="kpi-value">$ {{ calculateInventoryValue() | number:'1.0-0' }}</strong>
              <small class="kpi-detail">Total stock activo</small>
            </div>
          </div>
        </div>

        <!-- RESUMEN DE ESTADOS DE PEDIDOS -->
        <div class="business-panel">
          <div class="panel-header">
            <h3>Distribución de Estados de Pedidos</h3>
            <button class="btn-sm btn-outline" (click)="loadOrders()">Actualizar</button>
          </div>
          <div class="status-summary-bar">
            <div class="status-item">
              <span class="status-dot dot-gray"></span>
              <span>Creados: <strong>{{ countByStatus('CREADO') }}</strong></span>
            </div>
            <div class="status-item">
              <span class="status-dot dot-blue"></span>
              <span>Aceptados: <strong>{{ countByStatus('ACEPTADO') }}</strong></span>
            </div>
            <div class="status-item">
              <span class="status-dot dot-amber"></span>
              <span>En Preparación: <strong>{{ countByStatus('EN_PROCESO') }}</strong></span>
            </div>
            <div class="status-item">
              <span class="status-dot dot-green"></span>
              <span>Completados: <strong>{{ countByStatus('COMPLETADO') }}</strong></span>
            </div>
          </div>
        </div>

        <!-- RESUMEN DE COMANDAS RECIENTES -->
        <div class="business-panel">
          <div class="panel-header">
            <h3>Últimas Órdenes Registradas</h3>
            <button class="btn-sm btn-primary" (click)="activeTab = 'orders'">Ver Todas las Órdenes →</button>
          </div>
          <table class="styled-table">
            <thead>
              <tr><th>N° Orden</th><th>Detalle del Pedido</th><th>Estado</th><th>Acción Rápida</th></tr>
            </thead>
            <tbody>
              <tr *ngFor="let o of orders.slice(0, 5)">
                <td><strong>#{{ o.id }}</strong></td>
                <td>{{ o.descripcion }}</td>
                <td><span class="badge" [ngClass]="getOrderBadge(o.estado)">{{ o.estado }}</span></td>
                <td>
                  <button *ngIf="o.estado === 'CREADO' || o.estado === 'PENDIENTE'"
                          class="btn-sm btn-success"
                          (click)="acceptOrder(o.id)">
                    ✓ Aceptar Pedido
                  </button>
                  <span *ngIf="o.estado !== 'CREADO' && o.estado !== 'PENDIENTE'" class="text-muted">
                    Procesado
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- =================================================================== -->
      <!-- PESTAÑA 2: GESTIÓN DE PEDIDOS                                        -->
      <!-- =================================================================== -->
      <section *ngIf="activeTab === 'orders'" class="tab-content animate-fade">
        <div class="section-title">
          <h2>Gestión de Pedidos & Comandas</h2>
          <p>Control del ciclo de vida del pedido con mensajería asíncrona hacia RabbitMQ.</p>
        </div>

        <!-- FORMULARIO NUEVO PEDIDO -->
        <div class="card-action-box">
          <h4>➕ Crear Nuevo Pedido de Cliente</h4>
          <div class="form-row">
            <input type="text"
                   [(ngModel)]="newOrderDesc"
                   placeholder="Ej: 2 Hamburguesas Clásicas + Bebida 500cc (Mesa 4)"
                   class="input-full" />
            <button class="btn-primary" (click)="createNewOrder()" [disabled]="!newOrderDesc.trim() || isCreatingOrder">
              {{ isCreatingOrder ? 'Guardando...' : 'Crear Pedido' }}
            </button>
          </div>
        </div>

        <!-- TABLA COMPLETA DE PEDIDOS -->
        <div class="business-panel">
          <div class="panel-header">
            <h3>Listado de Pedidos</h3>
            <button class="btn-sm btn-outline" (click)="loadOrders()" [disabled]="isLoadingOrders">
              {{ isLoadingOrders ? 'Cargando...' : 'Actualizar Lista' }}
            </button>
          </div>

          <div *ngIf="errorOrders" class="alert-error">
            <strong>Error:</strong> {{ errorOrders }}
          </div>

          <table class="styled-table" *ngIf="orders.length > 0">
            <thead>
              <tr>
                <th>ID</th>
                <th>Descripción del Pedido</th>
                <th>Estado Actual</th>
                <th>Flujo Asíncrono RabbitMQ</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let o of orders">
                <td><strong>#{{ o.id }}</strong></td>
                <td>{{ o.descripcion }}</td>
                <td><span class="badge" [ngClass]="getOrderBadge(o.estado)">{{ o.estado }}</span></td>
                <td>
                  <button *ngIf="o.estado === 'CREADO' || o.estado === 'PENDIENTE'"
                          class="btn-sm btn-success"
                          (click)="acceptOrder(o.id)">
                    ⚡ Aceptar (Emitir Tareas a RabbitMQ)
                  </button>
                  <span *ngIf="o.estado === 'ACEPTADO'" class="tag-success">
                    ✓ Comandas y Factura Despachadas
                  </span>
                  <span *ngIf="o.estado !== 'CREADO' && o.estado !== 'PENDIENTE' && o.estado !== 'ACEPTADO'" class="text-muted">
                    {{ o.estado }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
          <div *ngIf="!isLoadingOrders && orders.length === 0" class="empty-state">
            <p>No hay pedidos registrados en el sistema.</p>
          </div>
        </div>
      </section>

      <!-- =================================================================== -->
      <!-- PESTAÑA 3: CATÁLOGO & MENÚ                                          -->
      <!-- =================================================================== -->
      <section *ngIf="activeTab === 'products'" class="tab-content animate-fade">
        <div class="section-title">
          <h2>Catálogo Gastronómico & Stock</h2>
          <p>Administración de platos, bebidas, precios y control de inventario.</p>
        </div>

        <!-- FORMULARIO PARA AGREGAR PRODUCTO -->
        <div class="card-action-box" *ngIf="showNewProductForm">
          <h4>➕ Agregar Nuevo Producto al Menú</h4>
          <div class="form-grid">
            <div class="form-group">
              <label>Nombre del Plato/Producto:</label>
              <input type="text" [(ngModel)]="newProduct.nombre" placeholder="Ej: Pizza Suprema Familiar" class="input-text" />
            </div>
            <div class="form-group">
              <label>Categoría:</label>
              <select [(ngModel)]="newProduct.categoria" class="input-select">
                <option value="Comida">Comida / Platos</option>
                <option value="Bebidas">Bebidas & Jugos</option>
                <option value="Postres">Postres & Dulces</option>
                <option value="Snacks">Snacks & Entradas</option>
              </select>
            </div>
            <div class="form-group">
              <label>Precio ($ CLP):</label>
              <input type="number" [(ngModel)]="newProduct.precio" placeholder="Ej: 12900" class="input-text" />
            </div>
            <div class="form-group">
              <label>Stock Inicial:</label>
              <input type="number" [(ngModel)]="newProduct.stock" placeholder="Ej: 25" class="input-text" />
            </div>
          </div>
          <div class="form-group" style="margin-top: 10px;">
            <label>Descripción:</label>
            <input type="text" [(ngModel)]="newProduct.descripcion" placeholder="Ingredientes o descripción del producto..." class="input-text" />
          </div>
          <div class="form-actions" style="margin-top: 12px; display: flex; gap: 10px;">
            <button class="btn-primary" (click)="saveProduct()" [disabled]="!newProduct.nombre || !newProduct.precio">
              Guardar en Catálogo
            </button>
            <button class="btn-outline" (click)="showNewProductForm = false">Cancelar</button>
          </div>
        </div>

        <!-- BARRA DE ACCIONES Y BÚSQUEDA -->
        <div class="catalog-toolbar">
          <div class="search-box">
            <input type="text" [(ngModel)]="productFilter" placeholder="🔍 Buscar plato o categoría..." class="input-text" />
          </div>
          <div class="toolbar-actions">
            <button class="btn-primary" (click)="showNewProductForm = !showNewProductForm">
              {{ showNewProductForm ? '✕ Cerrar Formulario' : '➕ Nuevo Producto' }}
            </button>
            <button class="btn-outline" (click)="loadProducts()" [disabled]="isLoadingProducts">
              Actualizar
            </button>
          </div>
        </div>

        <div *ngIf="errorProducts" class="alert-error">
          <strong>Error de Catálogo:</strong> {{ errorProducts }}
        </div>

        <!-- GRID DE TARJETAS DE PRODUCTOS -->
        <div class="products-grid" *ngIf="filteredProducts().length > 0">
          <div class="product-card" *ngFor="let p of filteredProducts()">
            <div class="card-top">
              <span class="category-tag">{{ p.categoria || 'Menú' }}</span>
              <span class="stock-badge" [ngClass]="p.stock > 5 ? 'stock-ok' : (p.stock > 0 ? 'stock-low' : 'stock-out')">
                {{ p.stock > 0 ? p.stock + ' en stock' : 'Agotado' }}
              </span>
            </div>
            <h4 class="product-name">{{ p.nombre }}</h4>
            <p class="product-desc">{{ p.descripcion || 'Sin descripción disponible.' }}</p>
            <div class="card-bottom">
              <span class="product-price">$ {{ p.precio | number:'1.0-0' }}</span>
              <button class="btn-sm btn-outline" (click)="adjustStock(p, 5)" title="Añadir 5 unidades">
                +5 Stock
              </button>
            </div>
          </div>
        </div>
        <div *ngIf="!isLoadingProducts && filteredProducts().length === 0" class="empty-state">
          <p>No se encontraron productos que coincidan con la búsqueda.</p>
        </div>
      </section>

      <!-- =================================================================== -->
      <!-- PESTAÑA 4: CONSOLA RABBITMQ & PRUEBAS DLQ (SECTOR DE EVALUACIÓN)     -->
      <!-- =================================================================== -->
      <section *ngIf="activeTab === 'rabbitmq'" class="tab-content animate-fade">
        <div class="section-title">
          <h2>Laboratorio RabbitMQ & Dead Letter Queue (DLQ)</h2>
          <p>Consola técnica para verificar el clúster, las 6 colas, exchanges y simular fallos para la defensa.</p>
        </div>

        <!-- TARJETA PRINCIPAL DE COLAS -->
        <div class="business-panel mq-special-panel">
          <div class="panel-header">
            <div>
              <h3>🐰 Estado del Clúster de Mensajería</h3>
              <small style="color: #64748b;">Consumidores con Manual ACK en puerto 8082 + Admin REST en BFF (8080)</small>
            </div>
            <div class="panel-header-actions">
              <button class="btn-sm btn-outline" (click)="loadQueues()" [disabled]="isLoadingQueues">
                {{ isLoadingQueues ? 'Cargando...' : 'Refrescar Colas' }}
              </button>
            </div>
          </div>

          <div *ngIf="errorQueues" class="alert-error">
            <strong>Error de conexión RabbitMQ:</strong> {{ errorQueues }}
          </div>

          <!-- TABLA DE COLAS -->
          <table class="styled-table" *ngIf="queues.length > 0">
            <thead>
              <tr>
                <th>Nombre de la Cola</th>
                <th>Mensajes (Ready)</th>
                <th>Consumidores</th>
                <th>Clasificación</th>
                <th>Acción de Limpieza</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let q of queues">
                <td><strong class="font-mono">{{ q.name }}</strong></td>
                <td>
                  <span class="badge" [ngClass]="q.messageCount > 0 ? 'badge-pendiente' : 'badge-completado'">
                    {{ q.messageCount }} mensajes
                  </span>
                </td>
                <td>{{ q.consumerCount }} escuchando</td>
                <td>
                  <span class="badge" [ngClass]="q.name.includes('.dlq') ? 'badge-cancelado' : 'badge-en_proceso'">
                    {{ q.name.includes('.dlq') ? '⚠️ DEAD LETTER QUEUE (DLQ)' : '⚡ COLA DE TRABAJO' }}
                  </span>
                </td>
                <td>
                  <button class="btn-sm btn-danger-outline" (click)="purgeQueue(q.name)">
                    Purgar
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- PANEL DE PRUEBAS PARA LA DEFENSA -->
        <div class="demo-grid">
          <!-- CAJA 1: SIMULACIÓN DE FALLO A DLQ -->
          <div class="demo-card">
            <h4>🧪 Simular Fallo y Desvío a DLQ (Pregunta P8)</h4>
            <p class="demo-desc">Envía un mensaje con fallo forzado para demostrar que el consumidor ejecuta <code class="code">basicNack(requeue=false)</code> y el mensaje aterriza en la cola DLQ.</p>
            <div class="form-group">
              <label>Selecciona el Flujo a Probar:</label>
              <select [(ngModel)]="selectedDlqTask" class="input-select">
                <option value="email">Notificación por Email (q.cmd.email → .dlq)</option>
                <option value="kitchen">Ticket de Cocina (q.cmd.kitchen → .dlq)</option>
                <option value="invoice">Generación de Factura (q.cmd.invoice → .dlq)</option>
              </select>
            </div>
            <button class="btn-danger btn-full" (click)="triggerSimulatedFailure()" [disabled]="isSendingDlq">
              {{ isSendingDlq ? 'Disparando Fallo...' : '🚨 Disparar Fallo hacia DLQ' }}
            </button>
          </div>

          <!-- CAJA 2: ADMIN API CREACIÓN DINÁMICA -->
          <div class="demo-card">
            <h4>⚙️ Microservicio Administrador REST (Pregunta P9)</h4>
            <p class="demo-desc">Crea una nueva cola dinámicamente en el clúster a través del endpoint validado <code class="code">POST /api/admin/rabbitmq/queues</code>.</p>
            <div class="form-group">
              <label>Nombre de la Nueva Cola:</label>
              <input type="text" [(ngModel)]="newQueueName" placeholder="ej: q.cmd.despacho" class="input-text" />
            </div>
            <button class="btn-primary btn-full" (click)="createCustomQueue()" [disabled]="!newQueueName.trim()">
              ➕ Crear Cola vía REST
            </button>
          </div>
        </div>
      </section>

      <!-- =================================================================== -->
      <!-- PESTAÑA 5: SEGURIDAD & AUDITORÍA JWT                                -->
      <!-- =================================================================== -->
      <section *ngIf="activeTab === 'security'" class="tab-content animate-fade">
        <div class="section-title">
          <h2>Seguridad Corporativa & Token JWT</h2>
          <p>Auditoría de identidad mediante Azure Entra ID (IDaaS) y validación en API Gateway.</p>
        </div>
        <app-token-info></app-token-info>
      </section>

    </div>
  `,
  styles: [`
    .dashboard-container { max-width: 1200px; margin: 0 auto; padding: 20px 16px; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; color: #1e293b; }

    /* HEADER */
    .app-header { display: flex; justify-content: space-between; align-items: center; background: linear-gradient(135deg, #0f172a, #1e293b); color: white; padding: 18px 24px; border-radius: 12px; margin-bottom: 20px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
    .brand-area { display: flex; align-items: center; gap: 14px; }
    .brand-logo { font-size: 2.2rem; background: rgba(255,255,255,0.1); width: 48px; height: 48px; display: flex; align-items: center; justify-content: center; border-radius: 10px; }
    .brand-title { font-size: 1.5rem; font-weight: 800; margin: 0; letter-spacing: -0.5px; }
    .brand-tagline { font-size: 0.85rem; margin: 2px 0 0 0; color: #94a3b8; }
    .user-profile { display: flex; align-items: center; gap: 16px; }
    .user-meta { display: flex; flex-direction: column; align-items: flex-end; }
    .user-name { font-size: 0.92rem; font-weight: 600; }
    .user-role-badge { font-size: 0.75rem; background: #3b82f6; color: white; padding: 2px 8px; border-radius: 12px; font-weight: bold; margin-top: 3px; }
    .btn-logout { background: rgba(239,68,68,0.2); color: #fca5a5; border: 1px solid rgba(239,68,68,0.4); padding: 7px 14px; border-radius: 8px; cursor: pointer; font-size: 0.85rem; font-weight: 600; transition: all 0.2s; }
    .btn-logout:hover { background: #ef4444; color: white; }

    /* PESTAÑAS (TABS) */
    .tabs-nav { display: flex; gap: 8px; border-bottom: 2px solid #e2e8f0; margin-bottom: 24px; overflow-x: auto; padding-bottom: 2px; }
    .tab-btn { background: transparent; border: none; padding: 12px 18px; font-size: 0.95rem; font-weight: 600; color: #64748b; cursor: pointer; border-bottom: 3px solid transparent; transition: all 0.2s; white-space: nowrap; }
    .tab-btn:hover { color: #0f172a; }
    .tab-btn.active { color: #2563eb; border-bottom-color: #2563eb; }
    .tab-btn-highlight.active { color: #ea580c; border-bottom-color: #ea580c; }

    /* TITULOS DE SECCION */
    .section-title { margin-bottom: 20px; }
    .section-title h2 { margin: 0; font-size: 1.3rem; font-weight: 700; color: #0f172a; }
    .section-title p { margin: 4px 0 0 0; font-size: 0.9rem; color: #64748b; }

    /* KPI CARDS */
    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 16px; margin-bottom: 24px; }
    .kpi-card { display: flex; align-items: center; gap: 16px; background: white; border-radius: 12px; padding: 18px 20px; box-shadow: 0 1px 3px rgba(0,0,0,0.06); border: 1px solid #e2e8f0; }
    .kpi-icon { font-size: 2rem; width: 48px; height: 48px; border-radius: 10px; display: flex; align-items: center; justify-content: center; }
    .card-blue .kpi-icon { background: #eff6ff; color: #2563eb; }
    .card-amber .kpi-icon { background: #fffbeb; color: #d97706; }
    .card-green .kpi-icon { background: #f0fdf4; color: #16a34a; }
    .card-purple .kpi-icon { background: #faf5ff; color: #9333ea; }
    .kpi-info { display: flex; flex-direction: column; }
    .kpi-label { font-size: 0.8rem; font-weight: 600; color: #64748b; text-transform: uppercase; }
    .kpi-value { font-size: 1.6rem; font-weight: 800; color: #0f172a; line-height: 1.2; }
    .kpi-detail { font-size: 0.75rem; color: #94a3b8; }

    /* PANELES DE NEGOCIO */
    .business-panel { background: white; border-radius: 12px; border: 1px solid #e2e8f0; margin-bottom: 24px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
    .panel-header { display: flex; justify-content: space-between; align-items: center; padding: 16px 20px; border-bottom: 1px solid #f1f5f9; background: #f8fafc; }
    .panel-header h3 { margin: 0; font-size: 1rem; font-weight: 700; color: #0f172a; }
    .status-summary-bar { display: flex; gap: 24px; padding: 16px 20px; flex-wrap: wrap; background: white; }
    .status-item { display: flex; align-items: center; gap: 8px; font-size: 0.9rem; }
    .status-dot { width: 10px; height: 10px; border-radius: 50%; }
    .dot-gray { background: #94a3b8; }
    .dot-blue { background: #3b82f6; }
    .dot-amber { background: #f59e0b; }
    .dot-green { background: #10b981; }

    /* TABLAS ESTILIZADAS */
    .styled-table { width: 100%; border-collapse: collapse; text-align: left; }
    .styled-table th { background: #f8fafc; padding: 12px 18px; font-size: 0.8rem; font-weight: 700; color: #64748b; text-transform: uppercase; border-bottom: 1px solid #e2e8f0; }
    .styled-table td { padding: 14px 18px; font-size: 0.9rem; border-bottom: 1px solid #f1f5f9; }
    .styled-table tr:hover td { background: #f8fafc; }
    .font-mono { font-family: monospace; }

    /* BADGES */
    .badge { padding: 4px 10px; border-radius: 20px; font-size: 0.78rem; font-weight: 700; display: inline-block; }
    .badge-default    { background: #f1f5f9; color: #475569; }
    .badge-pendiente  { background: #fef3c7; color: #92400e; }
    .badge-en_proceso { background: #dbeafe; color: #1e40af; }
    .badge-completado { background: #d1fae5; color: #065f46; }
    .badge-cancelado  { background: #fee2e2; color: #991b1b; }
    .tag-success { font-size: 0.85rem; color: #16a34a; font-weight: 600; }
    .text-muted { color: #94a3b8; font-size: 0.85rem; }

    /* BOTONES */
    .btn-primary { background: #2563eb; color: white; border: none; padding: 9px 18px; border-radius: 8px; font-size: 0.88rem; font-weight: 600; cursor: pointer; transition: all 0.2s; }
    .btn-primary:hover:not(:disabled) { background: #1d4ed8; }
    .btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
    .btn-outline { background: white; color: #334155; border: 1px solid #cbd5e1; padding: 8px 16px; border-radius: 8px; font-size: 0.85rem; font-weight: 600; cursor: pointer; }
    .btn-outline:hover:not(:disabled) { background: #f8fafc; border-color: #94a3b8; }
    .btn-sm { padding: 5px 12px; font-size: 0.78rem; border-radius: 6px; }
    .btn-success { background: #16a34a; color: white; border: none; font-weight: 600; cursor: pointer; }
    .btn-success:hover { background: #15803d; }
    .btn-danger { background: #dc2626; color: white; border: none; font-weight: 600; cursor: pointer; }
    .btn-danger:hover:not(:disabled) { background: #b91c1c; }
    .btn-danger-outline { background: white; color: #dc2626; border: 1px solid #fca5a5; font-weight: 600; cursor: pointer; }
    .btn-danger-outline:hover { background: #fee2e2; }
    .btn-full { width: 100%; padding: 10px; }

    /* CATÁLOGO DE PRODUCTOS */
    .catalog-toolbar { display: flex; justify-content: space-between; align-items: center; gap: 16px; margin-bottom: 20px; flex-wrap: wrap; }
    .search-box { flex: 1; min-width: 260px; }
    .toolbar-actions { display: flex; gap: 10px; }
    .products-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 18px; margin-bottom: 30px; }
    .product-card { background: white; border-radius: 12px; border: 1px solid #e2e8f0; padding: 18px; display: flex; flex-direction: column; justify-content: space-between; box-shadow: 0 1px 3px rgba(0,0,0,0.05); transition: transform 0.15s; }
    .product-card:hover { transform: translateY(-2px); box-shadow: 0 4px 10px rgba(0,0,0,0.08); }
    .card-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
    .category-tag { font-size: 0.72rem; font-weight: 700; color: #475569; background: #f1f5f9; padding: 2px 8px; border-radius: 6px; text-transform: uppercase; }
    .stock-badge { font-size: 0.75rem; font-weight: 700; padding: 2px 8px; border-radius: 12px; }
    .stock-ok { background: #dcfce7; color: #15803d; }
    .stock-low { background: #fef9c3; color: #a16207; }
    .stock-out { background: #fee2e2; color: #b91c1c; }
    .product-name { margin: 0 0 6px 0; font-size: 1.05rem; font-weight: 700; color: #0f172a; }
    .product-desc { font-size: 0.85rem; color: #64748b; margin: 0 0 16px 0; flex: 1; }
    .card-bottom { display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #f1f5f9; padding-top: 12px; }
    .product-price { font-size: 1.25rem; font-weight: 800; color: #0f172a; }

    /* FORMULARIOS Y ACCIONES */
    .card-action-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px 20px; margin-bottom: 24px; }
    .card-action-box h4 { margin: 0 0 12px 0; font-size: 0.95rem; color: #0f172a; font-weight: 700; }
    .form-row { display: flex; gap: 10px; }
    .input-full { flex: 1; padding: 10px 14px; border-radius: 8px; border: 1px solid #cbd5e1; font-size: 0.9rem; }
    .input-text, .input-select { width: 100%; padding: 9px 12px; border-radius: 8px; border: 1px solid #cbd5e1; font-size: 0.88rem; box-sizing: border-box; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px; }
    .form-group label { display: block; font-size: 0.8rem; font-weight: 600; color: #475569; margin-bottom: 4px; }

    /* RABBITMQ SPECIAL PANEL */
    .mq-special-panel { border-left: 4px solid #f97316; }
    .demo-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 20px; }
    @media (max-width: 768px) { .demo-grid { grid-template-columns: 1fr; } }
    .demo-card { background: white; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
    .demo-card h4 { margin: 0 0 8px 0; font-size: 0.98rem; font-weight: 700; color: #0f172a; }
    .demo-desc { font-size: 0.85rem; color: #64748b; margin-bottom: 16px; line-height: 1.4; }
    .code { font-family: monospace; background: #f1f5f9; padding: 2px 6px; border-radius: 4px; color: #0f172a; }

    /* ALERTAS & TOAST */
    .toast-alert { display: flex; justify-content: space-between; align-items: center; padding: 12px 18px; border-radius: 8px; margin-bottom: 20px; font-size: 0.9rem; }
    .toast-info { background: #eff6ff; border: 1px solid #bfdbfe; color: #1d4ed8; }
    .toast-close { background: none; border: none; font-size: 1.1rem; cursor: pointer; color: inherit; }
    .alert-error { padding: 12px 16px; background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; border-radius: 8px; font-size: 0.88rem; margin: 16px 0; }
    .empty-state { text-align: center; padding: 40px; color: #94a3b8; font-size: 0.9rem; }

    .animate-fade { animation: fadeIn 0.2s ease-in-out; }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
  `]
})
export class DashboardComponent implements OnInit, OnDestroy {
  activeTab: 'metrics' | 'orders' | 'products' | 'rabbitmq' | 'security' = 'metrics';

  orders: Order[] = [];
  products: Product[] = [];
  queues: QueueInfo[] = [];

  isLoadingOrders = false;
  errorOrders = '';
  isCreatingOrder = false;
  newOrderDesc = '';

  isLoadingProducts = false;
  errorProducts = '';
  productFilter = '';
  showNewProductForm = false;
  newProduct: Partial<Product> = {
    nombre: '',
    descripcion: '',
    precio: 0,
    stock: 10,
    categoria: 'Comida',
    estado: 'ACTIVO'
  };

  isLoadingQueues = false;
  errorQueues = '';
  notificationMsg = '';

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

  // --- MÉTODOS DE PEDIDOS ---
  loadOrders(): void {
    this.isLoadingOrders = true;
    this.errorOrders = '';
    this.http.get<Order[]>(`${environment.apiConfig.uri}/orders`).subscribe({
      next: data => { this.orders = data; this.isLoadingOrders = false; },
      error: err => { this.errorOrders = err.message ?? `Error ${err.status}`; this.isLoadingOrders = false; },
    });
  }

  createNewOrder(): void {
    if (!this.newOrderDesc.trim()) return;
    this.isCreatingOrder = true;
    this.http.post<Order>(`${environment.apiConfig.uri}/orders`, { descripcion: this.newOrderDesc.trim() }).subscribe({
      next: created => {
        this.orders.unshift(created);
        this.notificationMsg = `Pedido #${created.id} creado con éxito.`;
        this.newOrderDesc = '';
        this.isCreatingOrder = false;
      },
      error: err => {
        alert('Error al crear pedido: ' + (err.error?.message || err.message));
        this.isCreatingOrder = false;
      }
    });
  }

  acceptOrder(orderId: number): void {
    this.http.patch(`${environment.apiConfig.uri}/orders/${orderId}/status`, { estado: 'ACEPTADO' }).subscribe({
      next: () => {
        this.notificationMsg = `¡Pedido #${orderId} ACEPTADO! Tareas asíncronas emitidas a RabbitMQ (Email, Cocina, Factura).`;
        this.loadOrders();
        setTimeout(() => this.loadQueues(), 1000);
      },
      error: err => {
        alert(err.error?.error || 'Error al aceptar pedido');
      }
    });
  }

  // --- MÉTODOS DE PRODUCTOS ---
  loadProducts(): void {
    this.isLoadingProducts = true;
    this.errorProducts = '';
    this.http.get<Product[]>(`${environment.apiConfig.uri}/productos`).subscribe({
      next: data => { this.products = data; this.isLoadingProducts = false; },
      error: err => { this.errorProducts = err.message ?? `Error ${err.status}`; this.isLoadingProducts = false; },
    });
  }

  filteredProducts(): Product[] {
    if (!this.productFilter.trim()) return this.products;
    const term = this.productFilter.toLowerCase();
    return this.products.filter(p =>
      p.nombre.toLowerCase().includes(term) ||
      (p.categoria && p.categoria.toLowerCase().includes(term))
    );
  }

  saveProduct(): void {
    if (!this.newProduct.nombre || !this.newProduct.precio) return;
    this.http.post<Product>(`${environment.apiConfig.uri}/productos`, this.newProduct).subscribe({
      next: created => {
        this.products.unshift(created);
        this.notificationMsg = `Producto '${created.nombre}' agregado al catálogo con éxito.`;
        this.showNewProductForm = false;
        this.newProduct = { nombre: '', descripcion: '', precio: 0, stock: 10, categoria: 'Comida', estado: 'ACTIVO' };
      },
      error: err => {
        alert('Error al guardar producto: ' + (err.error?.message || err.message));
      }
    });
  }

  adjustStock(product: Product, delta: number): void {
    const newStock = Math.max(0, product.stock + delta);
    this.http.put<Product>(`${environment.apiConfig.uri}/productos/${product.id}`, {
      nombre: product.nombre,
      descripcion: product.descripcion,
      precio: product.precio,
      stock: newStock,
      categoria: product.categoria,
      estado: product.estado
    }).subscribe({
      next: updated => {
        product.stock = updated.stock;
        this.notificationMsg = `Stock de '${product.nombre}' actualizado a ${updated.stock} unidades.`;
      },
      error: err => alert('Error al actualizar stock: ' + err.message)
    });
  }

  // --- MÉTODOS DE RABBITMQ ---
  loadQueues(): void {
    this.isLoadingQueues = true;
    this.errorQueues = '';
    this.http.get<QueueInfo[]>(`${environment.apiConfig.uri}/admin/rabbitmq/queues`).subscribe({
      next: data => { this.queues = data; this.isLoadingQueues = false; },
      error: err => { this.errorQueues = err.message ?? `Error ${err.status}`; this.isLoadingQueues = false; },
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
        this.notificationMsg = `Simulación disparada: ${res.message}. El mensaje fue enviado a ${res.expectedDlq}.`;
        this.isSendingDlq = false;
        setTimeout(() => this.loadQueues(), 1000);
      },
      error: err => {
        alert('Error al simular fallo a DLQ: ' + (err.error?.message || err.message));
        this.isSendingDlq = false;
      }
    });
  }

  createCustomQueue(): void {
    if (!this.newQueueName.trim()) return;
    const body = { name: this.newQueueName.trim(), durable: true, autoDelete: false };
    this.http.post(`${environment.apiConfig.uri}/admin/rabbitmq/queues`, body).subscribe({
      next: () => {
        this.notificationMsg = `Cola '${this.newQueueName}' creada exitosamente vía RabbitAdmin API.`;
        this.newQueueName = '';
        this.loadQueues();
      },
      error: err => alert('Error al crear cola: ' + (err.error?.error || err.message))
    });
  }

  purgeQueue(queueName: string): void {
    this.http.post(`${environment.apiConfig.uri}/admin/rabbitmq/queues/${queueName}/purge`, {}).subscribe({
      next: (res: any) => {
        this.notificationMsg = `Cola '${queueName}' purgada exitosamente.`;
        this.loadQueues();
      },
      error: err => alert('Error al purgar cola: ' + err.message)
    });
  }

  // --- CÁLCULOS DE MÉTRICAS ---
  countActiveOrders(): number {
    return this.orders.filter(o => o.estado !== 'COMPLETADO' && o.estado !== 'CANCELADO').length;
  }

  countByStatus(status: string): number {
    return this.orders.filter(o => o.estado?.toUpperCase() === status).length;
  }

  calculateInventoryValue(): number {
    return this.products.reduce((acc, p) => acc + ((p.precio || 0) * (p.stock || 0)), 0);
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

  logout(): void {
    this.authService.logout();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
