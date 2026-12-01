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
  icono?: string;
}

export interface ComandaItem {
  product: Product;
  cantidad: number;
}

export interface QueueInfo {
  name: string;
  messageCount: number;
  consumerCount: number;
  status: string;
}

export interface KafkaTopicInfo {
  name: string;
  partitions: number;
  replicationFactor: number;
  retentionMs: string;
  retentionBytes?: string;
  cleanupPolicy: string;
}

export interface KafkaConsumerGroupInfo {
  groupId: string;
  state: string;
  membersCount: number;
  coordinator: string;
  topics: string[];
  totalLag?: number;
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
            <p class="brand-tagline">Plataforma de Comandas, Gastronomía & Logística Cloud Native</p>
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
        <button class="tab-btn tab-btn-comanda" [class.active]="activeTab === 'orders'" (click)="activeTab = 'orders'">
          🧾 Comandero & Pedidos
          <span class="tab-counter-badge" *ngIf="comandaItems.length > 0">{{ comandaItems.length }} en ticket</span>
          <span class="tab-counter-badge counter-muted" *ngIf="comandaItems.length === 0">({{ orders.length }})</span>
        </button>
        <button class="tab-btn" [class.active]="activeTab === 'products'" (click)="activeTab = 'products'">
          🍔 Catálogo Gastronómico ({{ products.length }})
        </button>
        <button class="tab-btn tab-btn-highlight" [class.active]="activeTab === 'rabbitmq'" (click)="activeTab = 'rabbitmq'">
          🐰 Consola RabbitMQ & DLQ
        </button>
        <button class="tab-btn tab-btn-kafka" [class.active]="activeTab === 'kafka'" (click)="activeTab = 'kafka'; loadKafkaData()">
          ⚡ Kafka Streaming & Analítica
        </button>
        <button class="tab-btn" [class.active]="activeTab === 'security'" (click)="activeTab = 'security'">
          🛡️ Auditoría JWT
        </button>
      </nav>

      <!-- NOTIFICACIONES GLOBALES TOAST -->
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
              <span class="kpi-label">Platos en Menú</span>
              <strong class="kpi-value">{{ products.length }}</strong>
              <small class="kpi-detail">Disponibles en el catálogo</small>
            </div>
          </div>

          <div class="kpi-card card-purple">
            <div class="kpi-icon">💰</div>
            <div class="kpi-info">
              <span class="kpi-label">Inventario Valorado</span>
              <strong class="kpi-value">$ {{ calculateInventoryValue() | number:'1.0-0' }}</strong>
              <small class="kpi-detail">Total valorización stock</small>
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
            <button class="btn-sm btn-primary" (click)="activeTab = 'orders'">Ir al Comandero →</button>
          </div>
          <table class="styled-table">
            <thead>
              <tr><th>N° Orden</th><th>Detalle de Comanda</th><th>Estado</th><th>Acción Rápida</th></tr>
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
                    ⚡ Aceptar Pedido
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
      <!-- PESTAÑA 2: COMANDERO DIGITAL & GESTIÓN DE PEDIDOS (POS VISUAL)      -->
      <!-- =================================================================== -->
      <section *ngIf="activeTab === 'orders'" class="tab-content animate-fade">
        <div class="section-title">
          <h2>Comandero Digital de Pedidos (Punto de Venta)</h2>
          <p>Selecciona los platos visualmente del catálogo para armar la comanda, guardarla en Oracle DB y disparar RabbitMQ.</p>
        </div>

        <!-- COMANDERO SPLIT LAYOUT -->
        <div class="pos-layout">

          <!-- COLUMNA IZQUIERDA: MENÚ VISUAL DE PRODUCTOS -->
          <div class="pos-catalog-panel">
            <div class="pos-header-actions">
              <div class="pos-category-chips">
                <button *ngFor="let cat of getAvailableCategories()"
                        class="chip-btn"
                        [class.active]="selectedCategory === cat"
                        (click)="selectedCategory = cat">
                  {{ cat === 'TODOS' ? '🍽️ Todos' : cat }}
                </button>
              </div>
              <div class="pos-search">
                <input type="text"
                       [(ngModel)]="comandaSearchTerm"
                       placeholder="🔍 Buscar plato, bebida o postre..."
                       class="input-search" />
              </div>
            </div>

            <!-- GRID VISUAL DE PRODUCTOS SELECCIONABLES -->
            <div class="pos-grid">
              <div class="pos-product-card"
                   *ngFor="let p of getComandaCatalog()"
                   (click)="addToComanda(p)"
                   [class.in-ticket]="getItemQtyInComanda(p) > 0">
                <div class="card-badge-row">
                  <span class="pos-card-icon">{{ getProductIcon(p) }}</span>
                  <span class="pos-qty-pill" *ngIf="getItemQtyInComanda(p) > 0">
                    {{ getItemQtyInComanda(p) }}x en ticket
                  </span>
                </div>
                <div class="pos-card-body">
                  <h4 class="pos-product-title">{{ p.nombre }}</h4>
                  <p class="pos-product-desc">{{ p.descripcion || 'Especialidad gastronómica de la casa.' }}</p>
                </div>
                <div class="pos-card-footer">
                  <span class="pos-product-price">$ {{ p.precio | number:'1.0-0' }}</span>
                  <button class="btn-add-ticket" (click)="$event.stopPropagation(); addToComanda(p)">
                    + Agregar
                  </button>
                </div>
              </div>
            </div>

            <div *ngIf="getComandaCatalog().length === 0" class="empty-state">
              <p>No se encontraron productos en esta categoría o con ese nombre.</p>
            </div>
          </div>

          <!-- COLUMNA DERECHA: TICKET DE COMANDA EN CURSO -->
          <div class="pos-ticket-panel">
            <div class="ticket-card">
              <div class="ticket-header">
                <div class="ticket-title-row">
                  <h3>🧾 Comanda Actual</h3>
                  <button class="btn-sm btn-clear" (click)="clearComanda()" [disabled]="comandaItems.length === 0">
                    Limpiar
                  </button>
                </div>

                <!-- CONFIGURACIÓN DE MESA Y CLIENTE -->
                <div class="ticket-meta-grid">
                  <div class="meta-field">
                    <label>Mesa / Destino:</label>
                    <select [(ngModel)]="selectedMesa" class="input-select-sm">
                      <option *ngFor="let m of mesasDisponibles" [value]="m">{{ m }}</option>
                    </select>
                  </div>
                  <div class="meta-field">
                    <label>Cliente / Nombre:</label>
                    <input type="text"
                           [(ngModel)]="clienteNombre"
                           placeholder="Ej: Mesa VIP, Carlos..."
                           class="input-text-sm" />
                  </div>
                </div>
              </div>

              <!-- ITEMS EN EL TICKET -->
              <div class="ticket-body">
                <div *ngIf="comandaItems.length === 0" class="ticket-empty">
                  <span class="ticket-empty-icon">🛒</span>
                  <p><strong>Comanda vacía</strong></p>
                  <small>Haz clic en cualquier plato del menú a la izquierda para armar el pedido.</small>
                </div>

                <div class="ticket-items-list" *ngIf="comandaItems.length > 0">
                  <div class="ticket-item-row" *ngFor="let item of comandaItems">
                    <div class="item-info">
                      <span class="item-name">{{ item.product.nombre }}</span>
                      <small class="item-unit-price">$ {{ item.product.precio | number:'1.0-0' }} c/u</small>
                    </div>

                    <div class="item-stepper">
                      <button class="btn-step" (click)="decreaseComandaQty(item)">−</button>
                      <span class="item-qty">{{ item.cantidad }}</span>
                      <button class="btn-step" (click)="increaseComandaQty(item)">+</button>
                    </div>

                    <div class="item-subtotal">
                      $ {{ (item.product.precio * item.cantidad) | number:'1.0-0' }}
                    </div>

                    <button class="btn-remove-item" (click)="removeComandaItem(item)" title="Quitar">
                      ✕
                    </button>
                  </div>
                </div>
              </div>

              <!-- OBSERVACIONES & NOTAS A COCINA -->
              <div class="ticket-notes-box" *ngIf="comandaItems.length > 0">
                <label>Notas para Cocina / Despacho:</label>
                <input type="text"
                       [(ngModel)]="comandaNotas"
                       placeholder="Ej: Sin sal, salsa aparte, bien cocido..."
                       class="input-text-sm" />
              </div>

              <!-- TOTALES Y CONFIRMACIÓN -->
              <div class="ticket-footer">
                <div class="ticket-totals-summary">
                  <div class="totals-line">
                    <span>Platos / Ítems:</span>
                    <strong>{{ getComandaCount() }} unidades</strong>
                  </div>
                  <div class="totals-line line-grand-total">
                    <span>TOTAL A PAGAR:</span>
                    <strong class="grand-total-amount">$ {{ getComandaTotal() | number:'1.0-0' }} CLP</strong>
                  </div>
                </div>

                <button class="btn-confirm-order"
                        (click)="confirmarComanda()"
                        [disabled]="comandaItems.length === 0 || isCreatingOrder">
                  <span *ngIf="!isCreatingOrder">🔥 Confirmar Pedido & Enviar a Cocina</span>
                  <span *ngIf="isCreatingOrder">⏳ Guardando Pedido en Oracle DB...</span>
                </button>
              </div>
            </div>
          </div>

        </div>

        <!-- ================================================================= -->
        <!-- TABLA COMPLETA DE PEDIDOS EN EL SISTEMA & DISPARADOR RABBITMQ     -->
        <!-- ================================================================= -->
        <div class="business-panel" style="margin-top: 30px;">
          <div class="panel-header">
            <div>
              <h3>📋 Historial de Pedidos & Estado de Flujo Asíncrono</h3>
              <small style="color: #64748b;">Los pedidos en estado CREADO pueden ser Aceptados para disparar eventos a RabbitMQ</small>
            </div>
            <button class="btn-sm btn-outline" (click)="loadOrders()" [disabled]="isLoadingOrders">
              {{ isLoadingOrders ? 'Cargando...' : 'Actualizar Historial' }}
            </button>
          </div>

          <div *ngIf="errorOrders" class="alert-error">
            <strong>Error:</strong> {{ errorOrders }}
          </div>

          <table class="styled-table" *ngIf="orders.length > 0">
            <thead>
              <tr>
                <th style="width: 70px;">ID</th>
                <th>Detalle de la Comanda</th>
                <th style="width: 140px;">Estado</th>
                <th style="width: 280px;">Flujo Asíncrono RabbitMQ</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let o of orders">
                <td><strong>#{{ o.id }}</strong></td>
                <td>
                  <div class="order-desc-text">{{ o.descripcion }}</div>
                </td>
                <td><span class="badge" [ngClass]="getOrderBadge(o.estado)">{{ o.estado }}</span></td>
                <td>
                  <button *ngIf="o.estado === 'CREADO' || o.estado === 'PENDIENTE'"
                          class="btn-sm btn-success btn-full"
                          (click)="acceptOrder(o.id)">
                    ⚡ Aceptar (Emitir Tareas a RabbitMQ)
                  </button>
                  <span *ngIf="o.estado === 'ACEPTADO'" class="tag-success">
                    ✓ Comandas emitidas a RabbitMQ
                  </span>
                  <span *ngIf="o.estado !== 'CREADO' && o.estado !== 'PENDIENTE' && o.estado !== 'ACEPTADO'" class="text-muted">
                    {{ o.estado }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
          <div *ngIf="!isLoadingOrders && orders.length === 0" class="empty-state">
            <p>No hay pedidos registrados en el sistema. ¡Crea el primero con el Comandero arriba!</p>
          </div>
        </div>
      </section>

      <!-- =================================================================== -->
      <!-- PESTAÑA 3: CATÁLOGO GASTRONÓMICO & STOCK                            -->
      <!-- =================================================================== -->
      <section *ngIf="activeTab === 'products'" class="tab-content animate-fade">
        <div class="section-title">
          <h2>Catálogo Gastronómico & Stock</h2>
          <p>Administración de platos, bebidas, precios y control de inventario en tiempo real.</p>
        </div>

        <!-- FORMULARIO PARA AGREGAR PRODUCTO -->
        <div class="card-action-box" *ngIf="showNewProductForm">
          <h4>➕ Agregar Nuevo Plato o Bebida al Menú</h4>
          <div class="form-grid">
            <div class="form-group">
              <label>Nombre del Producto:</label>
              <input type="text" [(ngModel)]="newProduct.nombre" placeholder="Ej: Pizza Suprema Familiar" class="input-text" />
            </div>
            <div class="form-group">
              <label>Categoría:</label>
              <select [(ngModel)]="newProduct.categoria" class="input-select">
                <option value="Platos Fuertes">Platos Fuertes</option>
                <option value="Comida">Comida / Hamburguesas</option>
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
              Guardar en Menú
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
            <div class="product-header-with-icon">
              <span class="big-icon">{{ getProductIcon(p) }}</span>
              <h4 class="product-name">{{ p.nombre }}</h4>
            </div>
            <p class="product-desc">{{ p.descripcion || 'Sin descripción disponible.' }}</p>
            <div class="card-bottom">
              <span class="product-price">$ {{ p.precio | number:'1.0-0' }}</span>
              <div class="card-btns">
                <button class="btn-sm btn-outline" (click)="adjustStock(p, 5)" title="Añadir 5 unidades">
                  +5 Stock
                </button>
                <button class="btn-sm btn-primary" (click)="addToComanda(p); activeTab = 'orders'" title="Añadir a la comanda activa">
                  + Comanda
                </button>
              </div>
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
          <p>Consola técnica para verificar el clúster (2 nodos), las 6 colas, exchanges y simular fallos para la defensa.</p>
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
      <!-- PESTAÑA 5: APACHE KAFKA STREAMING & ANALÍTICA (EP3)                 -->
      <!-- =================================================================== -->
      <section *ngIf="activeTab === 'kafka'" class="tab-content animate-fade">
        <div class="section-title">
          <h2>Streaming & Analítica en Tiempo Real (Apache Kafka)</h2>
          <p>Arquitectura orientada a eventos con 3 Brokers + 3 Zookeepers (RF=3), Tópicos particionados, Consumer Groups, Kafka Streams, DLT y Admin REST API.</p>
        </div>

        <!-- KPIs EN TIEMPO REAL DE STREAMING -->
        <div class="kpi-grid">
          <div class="kpi-card card-blue">
            <div class="kpi-icon">⚡</div>
            <div class="kpi-info">
              <span class="kpi-label">Eventos de Órdenes</span>
              <strong class="kpi-value">{{ kafkaAnalytics?.totalOrderEventsProcessed || 0 }}</strong>
              <small class="kpi-detail">Tópico pedidos360.orders.events</small>
              <small class="kpi-detail">Duplicados ignorados por idempotencia: {{ kafkaAnalytics?.totalDuplicatesIgnored || 0 }}</small>
            </div>
          </div>

          <div class="kpi-card card-green">
            <div class="kpi-icon">📈</div>
            <div class="kpi-info">
              <span class="kpi-label">Métricas Streaming</span>
              <strong class="kpi-value">{{ kafkaAnalytics?.totalMetricEventsProcessed || 0 }}</strong>
              <small class="kpi-detail">Tópico pedidos360.analytics.metrics</small>
            </div>
          </div>

          <div class="kpi-card card-amber">
            <div class="kpi-icon">👥</div>
            <div class="kpi-info">
              <span class="kpi-label">Consumer Groups</span>
              <strong class="kpi-value">{{ kafkaConsumerGroups.length }}</strong>
              <small class="kpi-detail">Procesamiento paralelo & fan-out</small>
            </div>
          </div>

          <div class="kpi-card card-purple">
            <div class="kpi-icon">🚨</div>
            <div class="kpi-info">
              <span class="kpi-label">Eventos en DLT</span>
              <strong class="kpi-value">{{ kafkaAnalytics?.totalDltEvents || 0 }}</strong>
              <small class="kpi-detail">pedidos360.orders.events.dlt</small>
            </div>
          </div>
        </div>

        <!-- ADMINISTRACIÓN DE TÓPICOS KAFKA -->
        <div class="business-panel kafka-special-panel">
          <div class="panel-header">
            <div>
              <h3>📡 Tópicos Kafka (Particiones, Réplicas, Retención & Cleanup)</h3>
              <small style="color: #64748b;">Gestionado vía Kafka AdminClient API (/api/admin/kafka/topics)</small>
            </div>
            <button class="btn-sm btn-outline" (click)="loadKafkaData()" [disabled]="isLoadingKafka">
              {{ isLoadingKafka ? 'Actualizando...' : 'Refrescar Kafka' }}
            </button>
          </div>

          <div *ngIf="errorKafka" class="alert-error" style="margin: 14px;">
            <strong>Aviso Clúster Kafka:</strong> {{ errorKafka }}
          </div>

          <table class="styled-table" *ngIf="kafkaTopics.length > 0">
            <thead>
              <tr>
                <th>Nombre del Tópico</th>
                <th>Particiones</th>
                <th>Réplicas</th>
                <th>Retención (Tiempo / Bytes)</th>
                <th>Cleanup Policy</th>
                <th>Acciones Admin</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let t of kafkaTopics">
                <td><strong class="font-mono">{{ t.name }}</strong></td>
                <td><span class="badge badge-en_proceso">{{ t.partitions }} part.</span></td>
                <td><span class="badge badge-completado">RF: {{ t.replicationFactor }}</span></td>
                <td class="font-mono">
                  <div>{{ t.retentionMs }} ms</div>
                  <small class="text-muted">{{ t.retentionBytes ?? 'Sin límite' }} bytes</small>
                </td>
                <td><span class="badge badge-default">{{ t.cleanupPolicy }}</span></td>
                <td style="display: flex; gap: 6px;">
                  <button class="btn-sm btn-outline" (click)="updateKafkaTopicRetention(t.name)">
                    ⏱️ Ajustar Retención
                  </button>
                  <button class="btn-sm btn-danger-outline" (click)="deleteKafkaTopic(t.name)"
                          [disabled]="t.name.startsWith('pedidos360.')">
                    Eliminar
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- CREAR TÓPICO + LABORATORIO DE STREAMING Y ERRORES DLT -->
        <div class="demo-grid">
          <div class="demo-card">
            <h4>➕ Crear Nuevo Tópico Kafka (Admin API)</h4>
            <p class="demo-desc">Crea un tópico con particiones, factor de replicación, retención y <code class="code">cleanup.policy</code> personalizados.</p>
            <div class="form-grid">
              <div class="form-group">
                <label>Nombre del Tópico:</label>
                <input type="text" [(ngModel)]="newKafkaTopic.name" placeholder="ej: pedidos360.audit.custom" class="input-text" />
              </div>
              <div class="form-group">
                <label>Particiones / Réplicas:</label>
                <div style="display: flex; gap: 6px;">
                  <input type="number" [(ngModel)]="newKafkaTopic.partitions" min="1" class="input-text" title="Particiones" />
                  <input type="number" [(ngModel)]="newKafkaTopic.replicationFactor" min="1" max="3" class="input-text" title="Factor Replicación" />
                </div>
              </div>
              <div class="form-group">
                <label>Retención (ms):</label>
                <input type="text" [(ngModel)]="newKafkaTopic.retentionMs" class="input-text" />
              </div>
              <div class="form-group">
                <label>Retención (bytes, opcional):</label>
                <input type="text" [(ngModel)]="newKafkaTopic.retentionBytes" placeholder="52428800" class="input-text" />
              </div>
              <div class="form-group">
                <label>Cleanup Policy:</label>
                <select [(ngModel)]="newKafkaTopic.cleanupPolicy" class="input-select">
                  <option value="delete">delete</option>
                  <option value="compact">compact</option>
                  <option value="compact,delete">compact,delete</option>
                </select>
              </div>
            </div>
            <button class="btn-primary btn-full" style="margin-top: 12px;"
                    (click)="createKafkaTopic()"
                    [disabled]="!newKafkaTopic.name.trim()">
              ➕ Crear Tópico vía AdminClient
            </button>
          </div>

          <div class="demo-card">
            <h4>🧪 Laboratorio Streaming, Reintentos & DLT</h4>
            <p class="demo-desc">Prueba el flujo de eventos tipados (<code class="code">OrderStreamEventDTO</code>) o simula un fallo para evidenciar los reintentos y el envío al <code class="code">.dlt</code>.</p>
            <div style="display: flex; flex-direction: column; gap: 10px; margin-top: 18px;">
              <button class="btn-success btn-full" (click)="simulateKafkaEvent(false)" [disabled]="isSimulatingKafka">
                ⚡ Emitir Evento de Streaming Válido
              </button>
              <button class="btn-danger btn-full" (click)="simulateKafkaEvent(true)" [disabled]="isSimulatingKafka">
                🚨 Simular Payload Defectuoso (Reintentos → DLT)
              </button>
              <button class="btn-primary btn-full" (click)="runKafkaLoadTest()" [disabled]="isSimulatingKafka">
                🚀 Prueba de Carga (500 eventos)
              </button>
              <button class="btn-outline btn-full" (click)="reprocessKafkaDlt()" [disabled]="isSimulatingKafka">
                ♻️ Reprocesar Mensajes DLT
              </button>
            </div>
          </div>
        </div>

        <!-- CONSUMER GROUPS INSPECTOR & EVENTOS RECIENTES -->
        <div class="demo-grid" style="margin-top: 20px;">
          <div class="business-panel" style="margin-bottom: 0;">
            <div class="panel-header">
              <h3>👥 Consumer Groups Activos</h3>
            </div>
            <table class="styled-table" *ngIf="kafkaConsumerGroups.length > 0">
              <thead>
                <tr><th>Group ID</th><th>Estado</th><th>Miembros</th><th>Lag</th><th>Particiones Asignadas</th></tr>
              </thead>
              <tbody>
                <tr *ngFor="let cg of kafkaConsumerGroups">
                  <td><strong class="font-mono">{{ cg.groupId }}</strong></td>
                  <td><span class="badge badge-completado">{{ cg.state }}</span></td>
                  <td>{{ cg.membersCount }}</td>
                  <td>
                    <span class="badge" [ngClass]="(cg.totalLag ?? 0) > 0 ? 'badge-pendiente' : 'badge-completado'">
                      {{ cg.totalLag ?? 0 }}
                    </span>
                  </td>
                  <td style="font-size: 0.78rem;" class="font-mono">{{ cg.topics.join(', ') || 'Sin asignaciones' }}</td>
                </tr>
              </tbody>
            </table>
            <div *ngIf="kafkaConsumerGroups.length === 0" class="empty-state">
              <p>No hay Consumer Groups activos detectados.</p>
            </div>
          </div>

          <div class="business-panel" style="margin-bottom: 0;">
            <div class="panel-header">
              <h3>📜 Últimos Eventos Consumidos en Streaming</h3>
            </div>
            <div style="max-height: 260px; overflow-y: auto; padding: 12px;">
              <div *ngFor="let ev of (kafkaAnalytics?.recentEvents || [])"
                   style="padding: 8px 10px; border-bottom: 1px solid #f1f5f9; font-size: 0.82rem;">
                <div style="display: flex; justify-content: space-between;">
                  <span class="badge" [ngClass]="ev.eventType === 'DLT_CAPTURED' ? 'badge-cancelado' : 'badge-en_proceso'">
                    {{ ev.eventType }}
                  </span>
                  <span class="font-mono text-muted">P{{ ev.partition }} | Offset {{ ev.offset }}</span>
                </div>
                <div style="margin-top: 4px; color: #334155;">{{ ev.summary }}</div>
              </div>
              <div *ngIf="!(kafkaAnalytics?.recentEvents?.length)" class="empty-state">
                <p>Aún no se registran eventos de streaming en esta sesión.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- =================================================================== -->
      <!-- PESTAÑA 6: SEGURIDAD & AUDITORÍA JWT                                -->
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
    .dashboard-container { max-width: 1260px; margin: 0 auto; padding: 20px 16px; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; color: #1e293b; }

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
    .tab-btn { background: transparent; border: none; padding: 12px 18px; font-size: 0.95rem; font-weight: 600; color: #64748b; cursor: pointer; border-bottom: 3px solid transparent; transition: all 0.2s; white-space: nowrap; display: flex; align-items: center; gap: 8px; }
    .tab-btn:hover { color: #0f172a; }
    .tab-btn.active { color: #2563eb; border-bottom-color: #2563eb; }
    .tab-btn-comanda.active { color: #0284c7; border-bottom-color: #0284c7; }
    .tab-btn-highlight.active { color: #ea580c; border-bottom-color: #ea580c; }
    .tab-counter-badge { font-size: 0.75rem; background: #0284c7; color: white; padding: 2px 8px; border-radius: 12px; font-weight: 700; }
    .counter-muted { background: #e2e8f0; color: #475569; }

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

    /* ======================================================== */
    /* COMANDERO (POS) LAYOUT & ESTILOS                         */
    /* ======================================================== */
    .pos-layout { display: grid; grid-template-columns: 1.6fr 1fr; gap: 20px; align-items: start; }
    @media (max-width: 992px) { .pos-layout { grid-template-columns: 1fr; } }

    /* CATALOGO VISUAL IZQUIERDO */
    .pos-catalog-panel { background: white; border-radius: 14px; border: 1px solid #e2e8f0; padding: 18px; box-shadow: 0 1px 4px rgba(0,0,0,0.04); }
    .pos-header-actions { display: flex; flex-direction: column; gap: 12px; margin-bottom: 18px; }
    .pos-category-chips { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 4px; }
    .chip-btn { background: #f1f5f9; border: 1px solid #cbd5e1; padding: 6px 14px; border-radius: 20px; font-size: 0.82rem; font-weight: 600; color: #475569; cursor: pointer; transition: all 0.2s; white-space: nowrap; }
    .chip-btn:hover { background: #e2e8f0; }
    .chip-btn.active { background: #0284c7; color: white; border-color: #0284c7; }
    .pos-search { width: 100%; }
    .input-search { width: 100%; padding: 10px 14px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 0.88rem; box-sizing: border-box; }

    .pos-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 14px; max-height: 540px; overflow-y: auto; padding-right: 4px; }
    .pos-product-card { background: #ffffff; border: 1.5px solid #e2e8f0; border-radius: 12px; padding: 12px; display: flex; flex-direction: column; justify-content: space-between; cursor: pointer; transition: all 0.15s ease-in-out; position: relative; }
    .pos-product-card:hover { transform: translateY(-3px); border-color: #0284c7; box-shadow: 0 4px 12px rgba(2,132,199,0.12); }
    .pos-product-card.in-ticket { border-color: #0284c7; background: #f0f9ff; }
    .card-badge-row { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 6px; }
    .pos-card-icon { font-size: 1.8rem; line-height: 1; }
    .pos-qty-pill { font-size: 0.72rem; font-weight: 700; background: #0284c7; color: white; padding: 2px 8px; border-radius: 12px; }
    .pos-card-body { margin-bottom: 10px; }
    .pos-product-title { margin: 0 0 4px 0; font-size: 0.95rem; font-weight: 700; color: #0f172a; line-height: 1.25; }
    .pos-product-desc { margin: 0; font-size: 0.75rem; color: #64748b; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .pos-card-footer { display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #f1f5f9; padding-top: 8px; }
    .pos-product-price { font-size: 1.05rem; font-weight: 800; color: #0f172a; }
    .btn-add-ticket { background: #eff6ff; color: #0284c7; border: 1px solid #bfdbfe; font-size: 0.75rem; font-weight: 700; padding: 4px 10px; border-radius: 6px; cursor: pointer; transition: all 0.2s; }
    .btn-add-ticket:hover { background: #0284c7; color: white; }

    /* TICKET DE COMANDA DERECHO */
    .pos-ticket-panel { position: sticky; top: 16px; }
    .ticket-card { background: #ffffff; border: 2px solid #cbd5e1; border-radius: 14px; box-shadow: 0 4px 16px rgba(0,0,0,0.06); display: flex; flex-direction: column; overflow: hidden; }
    .ticket-header { background: #f8fafc; padding: 14px 18px; border-bottom: 2px dashed #cbd5e1; }
    .ticket-title-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
    .ticket-title-row h3 { margin: 0; font-size: 1.05rem; font-weight: 800; color: #0f172a; }
    .btn-clear { background: #fee2e2; color: #dc2626; border: 1px solid #fca5a5; font-weight: 600; cursor: pointer; }
    .btn-clear:hover:not(:disabled) { background: #dc2626; color: white; }
    .btn-clear:disabled { opacity: 0.4; cursor: not-allowed; }

    .ticket-meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .meta-field label { display: block; font-size: 0.72rem; font-weight: 700; color: #64748b; margin-bottom: 2px; text-transform: uppercase; }
    .input-select-sm, .input-text-sm { width: 100%; padding: 6px 8px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 0.82rem; box-sizing: border-box; }

    .ticket-body { padding: 14px 18px; min-height: 180px; max-height: 280px; overflow-y: auto; }
    .ticket-empty { text-align: center; padding: 24px 10px; color: #94a3b8; }
    .ticket-empty-icon { font-size: 2.2rem; display: block; margin-bottom: 8px; }

    .ticket-items-list { display: flex; flex-direction: column; gap: 10px; }
    .ticket-item-row { display: flex; align-items: center; gap: 8px; padding-bottom: 8px; border-bottom: 1px solid #f1f5f9; font-size: 0.85rem; }
    .item-info { flex: 1; min-width: 0; }
    .item-name { font-weight: 600; color: #0f172a; display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .item-unit-price { color: #64748b; font-size: 0.72rem; }
    .item-stepper { display: flex; align-items: center; gap: 6px; }
    .btn-step { width: 22px; height: 22px; border-radius: 4px; border: 1px solid #cbd5e1; background: #f8fafc; font-weight: 800; cursor: pointer; font-size: 0.85rem; line-height: 1; display: flex; align-items: center; justify-content: center; }
    .btn-step:hover { background: #e2e8f0; }
    .item-qty { font-weight: 700; font-size: 0.85rem; min-width: 14px; text-align: center; }
    .item-subtotal { font-weight: 700; color: #0f172a; font-size: 0.85rem; min-width: 55px; text-align: right; }
    .btn-remove-item { background: none; border: none; color: #94a3b8; cursor: pointer; font-size: 0.85rem; padding: 2px 4px; }
    .btn-remove-item:hover { color: #dc2626; }

    .ticket-notes-box { padding: 8px 18px 12px 18px; border-top: 1px dashed #e2e8f0; background: #fcfcfc; }
    .ticket-notes-box label { display: block; font-size: 0.72rem; font-weight: 700; color: #64748b; margin-bottom: 3px; }

    .ticket-footer { background: #f8fafc; padding: 14px 18px; border-top: 2px dashed #cbd5e1; }
    .ticket-totals-summary { margin-bottom: 12px; }
    .totals-line { display: flex; justify-content: space-between; font-size: 0.82rem; color: #64748b; margin-bottom: 4px; }
    .line-grand-total { font-size: 1rem; color: #0f172a; border-top: 1px solid #e2e8f0; padding-top: 8px; margin-top: 6px; }
    .grand-total-amount { font-size: 1.25rem; font-weight: 800; color: #0284c7; }
    .btn-confirm-order { width: 100%; background: linear-gradient(135deg, #0284c7, #0369a1); color: white; border: none; padding: 12px; border-radius: 8px; font-size: 0.95rem; font-weight: 700; cursor: pointer; transition: all 0.2s; box-shadow: 0 2px 6px rgba(2,132,199,0.3); }
    .btn-confirm-order:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(2,132,199,0.4); }
    .btn-confirm-order:disabled { opacity: 0.5; cursor: not-allowed; box-shadow: none; }

    /* TABLA DE HISTORIAL DE PEDIDOS */
    .order-desc-text { font-size: 0.88rem; font-weight: 500; color: #1e293b; max-width: 480px; word-break: break-word; }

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
    .product-header-with-icon { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; }
    .big-icon { font-size: 1.8rem; }
    .category-tag { font-size: 0.72rem; font-weight: 700; color: #475569; background: #f1f5f9; padding: 2px 8px; border-radius: 6px; text-transform: uppercase; }
    .stock-badge { font-size: 0.75rem; font-weight: 700; padding: 2px 8px; border-radius: 12px; }
    .stock-ok { background: #dcfce7; color: #15803d; }
    .stock-low { background: #fef9c3; color: #a16207; }
    .stock-out { background: #fee2e2; color: #b91c1c; }
    .product-name { margin: 0; font-size: 1.05rem; font-weight: 700; color: #0f172a; }
    .product-desc { font-size: 0.85rem; color: #64748b; margin: 0 0 16px 0; flex: 1; }
    .card-bottom { display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #f1f5f9; padding-top: 12px; }
    .card-btns { display: flex; gap: 6px; }
    .product-price { font-size: 1.25rem; font-weight: 800; color: #0f172a; }

    /* FORMULARIOS Y ACCIONES */
    .card-action-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px 20px; margin-bottom: 24px; }
    .card-action-box h4 { margin: 0 0 12px 0; font-size: 0.95rem; color: #0f172a; font-weight: 700; }
    .input-text, .input-select { width: 100%; padding: 9px 12px; border-radius: 8px; border: 1px solid #cbd5e1; font-size: 0.88rem; box-sizing: border-box; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px; }
    .form-group label { display: block; font-size: 0.8rem; font-weight: 600; color: #475569; margin-bottom: 4px; }

    /* RABBITMQ & KAFKA SPECIAL PANELS */
    .mq-special-panel { border-left: 4px solid #f97316; }
    .kafka-special-panel { border-left: 4px solid #7c3aed; }
    .tab-btn-kafka.active { color: #7c3aed; border-bottom-color: #7c3aed; }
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
  activeTab: 'metrics' | 'orders' | 'products' | 'rabbitmq' | 'kafka' | 'security' = 'orders';

  orders: Order[] = [];
  products: Product[] = [];
  queues: QueueInfo[] = [];

  // Comanda Activa (POS Ticket)
  comandaItems: ComandaItem[] = [];
  selectedMesa: string = 'Mesa 1';
  mesasDisponibles: string[] = ['Mesa 1', 'Mesa 2', 'Mesa 3', 'Mesa 4', 'Mesa 5', 'Barra Principal', 'Terraza', 'Delivery / Despacho', 'Para Llevar'];
  clienteNombre: string = '';
  comandaNotas: string = '';
  selectedCategory: string = 'TODOS';
  comandaSearchTerm: string = '';

  isLoadingOrders = false;
  errorOrders = '';
  isCreatingOrder = false;

  isLoadingProducts = false;
  errorProducts = '';
  productFilter = '';
  showNewProductForm = false;
  newProduct: Partial<Product> = {
    nombre: '',
    descripcion: '',
    precio: 0,
    stock: 15,
    categoria: 'Comida',
    estado: 'ACTIVO'
  };

  isLoadingQueues = false;
  errorQueues = '';
  notificationMsg = '';

  selectedDlqTask = 'email';
  isSendingDlq = false;
  newQueueName = '';

  // Estado Kafka Streaming & Analítica (EP3)
  kafkaTopics: KafkaTopicInfo[] = [];
  kafkaConsumerGroups: KafkaConsumerGroupInfo[] = [];
  kafkaAnalytics: any = null;
  isLoadingKafka = false;
  errorKafka = '';
  isSimulatingKafka = false;
  newKafkaTopic = {
    name: '',
    partitions: 3,
    replicationFactor: 3,
    retentionMs: '604800000',
    retentionBytes: '52428800',
    cleanupPolicy: 'delete'
  };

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

  // --- MÉTODOS DE COMANDA (POS) ---
  getAvailableCategories(): string[] {
    const cats = new Set<string>();
    this.products.forEach(p => {
      if (p.categoria) cats.add(p.categoria);
    });
    return ['TODOS', ...Array.from(cats)];
  }

  getComandaCatalog(): Product[] {
    return this.products.filter(p => {
      const matchCat = this.selectedCategory === 'TODOS' ||
        (p.categoria && p.categoria.toLowerCase() === this.selectedCategory.toLowerCase());
      const term = this.comandaSearchTerm.trim().toLowerCase();
      const matchSearch = !term ||
        p.nombre.toLowerCase().includes(term) ||
        (p.descripcion && p.descripcion.toLowerCase().includes(term));
      return matchCat && matchSearch;
    });
  }

  getItemQtyInComanda(product: Product): number {
    const item = this.comandaItems.find(i => i.product.id === product.id);
    return item ? item.cantidad : 0;
  }

  addToComanda(product: Product): void {
    const item = this.comandaItems.find(i => i.product.id === product.id);
    if (item) {
      item.cantidad++;
    } else {
      this.comandaItems.push({ product, cantidad: 1 });
    }
    this.notificationMsg = `✓ "${product.nombre}" añadido al ticket de comanda.`;
  }

  increaseComandaQty(item: ComandaItem): void {
    item.cantidad++;
  }

  decreaseComandaQty(item: ComandaItem): void {
    if (item.cantidad > 1) {
      item.cantidad--;
    } else {
      this.removeComandaItem(item);
    }
  }

  removeComandaItem(item: ComandaItem): void {
    this.comandaItems = this.comandaItems.filter(i => i.product.id !== item.product.id);
  }

  clearComanda(): void {
    this.comandaItems = [];
    this.comandaNotas = '';
  }

  getComandaTotal(): number {
    return this.comandaItems.reduce((acc, i) => acc + (i.product.precio * i.cantidad), 0);
  }

  getComandaCount(): number {
    return this.comandaItems.reduce((acc, i) => acc + i.cantidad, 0);
  }

  confirmarComanda(): void {
    if (this.comandaItems.length === 0) return;
    this.isCreatingOrder = true;

    // Resumen legible y completo de los productos para la comanda
    const itemsResumen = this.comandaItems
      .map(i => `${i.cantidad}x ${i.product.nombre} ($${(i.product.precio * i.cantidad).toLocaleString('es-CL')})`)
      .join(', ');

    const mesaTag = `[${this.selectedMesa}]`;
    const clienteTag = this.clienteNombre.trim() ? ` (Cliente: ${this.clienteNombre.trim()})` : '';
    const totalTag = ` | Total: $${this.getComandaTotal().toLocaleString('es-CL')}`;
    const notasTag = this.comandaNotas.trim() ? ` | Obs: ${this.comandaNotas.trim()}` : '';

    const descripcion = `${mesaTag}${clienteTag} ${itemsResumen}${totalTag}${notasTag}`.trim();

    this.http.post<Order>(`${environment.apiConfig.uri}/orders`, { descripcion }).subscribe({
      next: created => {
        this.orders.unshift(created);
        this.notificationMsg = `¡Pedido #${created.id} generado exitosamente en Oracle DB por $${this.getComandaTotal().toLocaleString('es-CL')}! Puedes aceptarlo abajo para disparar RabbitMQ.`;
        this.clearComanda();
        this.isCreatingOrder = false;
      },
      error: err => {
        alert('Error al crear pedido en backend: ' + (err.error?.message || err.error?.error || err.message));
        this.isCreatingOrder = false;
      }
    });
  }

  getProductIcon(product: Product): string {
    if (product.icono) return product.icono;
    const name = (product.nombre || '').toLowerCase();
    const cat = (product.categoria || '').toLowerCase();
    if (name.includes('pizza')) return '🍕';
    if (name.includes('hamburguesa') || name.includes('burger')) return '🍔';
    if (name.includes('mechada') || name.includes('sandwich') || name.includes('churrasco') || name.includes('lomito')) return '🥪';
    if (name.includes('papa') || name.includes('snack') || name.includes('nachos') || name.includes('empanada')) return '🍟';
    if (name.includes('coca') || name.includes('bebida') || name.includes('jugo') || name.includes('agua') || cat.includes('bebida')) return '🥤';
    if (name.includes('cerveza') || name.includes('ipa') || name.includes('schop') || name.includes('trago')) return '🍺';
    if (name.includes('cafe') || name.includes('café') || name.includes('cortado')) return '☕';
    if (name.includes('postre') || name.includes('tiramisu') || name.includes('brownie') || name.includes('torta') || name.includes('helado') || cat.includes('postre')) return '🍰';
    if (name.includes('ensalada') || name.includes('saludable')) return '🥗';
    if (cat.includes('comida') || cat.includes('platos')) return '🍽️';
    if (cat.includes('informatica') || name.includes('laptop')) return '💻';
    if (name.includes('monitor')) return '🖥️';
    if (name.includes('teclado') || name.includes('mouse')) return '⌨️';
    return '🍽️';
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
      next: data => {
        if (data && data.length > 0) {
          this.products = data;
        } else {
          this.products = this.getDefaultProducts();
        }
        this.isLoadingProducts = false;
      },
      error: () => {
        // En caso de que el microservicio esté iniciando o BD limpia, usamos el menú gastronómico inicial
        this.products = this.getDefaultProducts();
        this.isLoadingProducts = false;
      },
    });
  }

  getDefaultProducts(): Product[] {
    return [
      { id: 1, nombre: 'Pizza Cuatro Quesos Familiar', descripcion: 'Mozzarella, gorgonzola, parmesano y gouda artesanal', precio: 13990, stock: 20, categoria: 'Platos Fuertes', estado: 'ACTIVO', icono: '🍕' },
      { id: 2, nombre: 'Hamburguesa Doble Smash Cheddar', descripcion: 'Doble carne angus, bacon ahumado, cebolla caramelizada', precio: 8990, stock: 25, categoria: 'Comida', estado: 'ACTIVO', icono: '🍔' },
      { id: 3, nombre: 'Sandwich Mechada Luco en Marraqueta', descripcion: 'Carne mechada de larga cocción con queso mantecoso derretido', precio: 7500, stock: 18, categoria: 'Comida', estado: 'ACTIVO', icono: '🥪' },
      { id: 4, nombre: 'Papas Rústicas Cheddar & Bacon', descripcion: 'Porción generosa de papas fritas rústicas con salsa cheddar', precio: 5200, stock: 35, categoria: 'Snacks', estado: 'ACTIVO', icono: '🍟' },
      { id: 5, nombre: 'Bebida Coca-Cola Original 1.5L', descripcion: 'Bebida gaseosa descartable bien helada', precio: 2800, stock: 50, categoria: 'Bebidas', estado: 'ACTIVO', icono: '🥤' },
      { id: 6, nombre: 'Cerveza Austral Calafate 500cc', descripcion: 'Cerveza artesanal patagónica con toques de calafate', precio: 3990, stock: 30, categoria: 'Bebidas', estado: 'ACTIVO', icono: '🍺' },
      { id: 7, nombre: 'Jugo Natural de Frambuesa 500cc', descripcion: 'Preparado con pulpa de frambuesa fresca sin conservantes', precio: 3200, stock: 20, categoria: 'Bebidas', estado: 'ACTIVO', icono: '🥤' },
      { id: 8, nombre: 'Tiramisú Tradicional Italiano', descripcion: 'Café espresso, queso mascarpone y cacao amargo', precio: 4500, stock: 15, categoria: 'Postres', estado: 'ACTIVO', icono: '🍰' },
      { id: 9, nombre: 'Brownie Tibio con Helado de Vainilla', descripcion: 'Bizcocho de chocolate con nueces y bola de helado artesanal', precio: 4800, stock: 12, categoria: 'Postres', estado: 'ACTIVO', icono: '🍰' },
    ];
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
        this.notificationMsg = `Plato '${created.nombre}' agregado al catálogo con éxito.`;
        this.showNewProductForm = false;
        this.newProduct = { nombre: '', descripcion: '', precio: 0, stock: 15, categoria: 'Comida', estado: 'ACTIVO' };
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
      error: () => {
        product.stock = newStock;
        this.notificationMsg = `Stock de '${product.nombre}' actualizado a ${newStock} unidades (local).`;
      }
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
      next: () => {
        this.notificationMsg = `Cola '${queueName}' purgada exitosamente.`;
        this.loadQueues();
      },
      error: err => alert('Error al purgar cola: ' + err.message)
    });
  }

  // --- MÉTODOS DE APACHE KAFKA & ANALÍTICA ---
  loadKafkaData(): void {
    this.isLoadingKafka = true;
    this.errorKafka = '';

    this.http.get<KafkaTopicInfo[]>(`${environment.apiConfig.uri}/admin/kafka/topics`).subscribe({
      next: data => { this.kafkaTopics = data; this.isLoadingKafka = false; },
      error: err => { this.errorKafka = err.error?.error || err.message || 'Error conectando a Kafka'; this.isLoadingKafka = false; }
    });

    this.http.get<KafkaConsumerGroupInfo[]>(`${environment.apiConfig.uri}/admin/kafka/consumer-groups`).subscribe({
      next: data => { this.kafkaConsumerGroups = data; },
      error: () => {}
    });

    this.http.get<any>(`${environment.apiConfig.uri}/admin/kafka/analytics`).subscribe({
      next: data => { this.kafkaAnalytics = data; },
      error: () => {}
    });
  }

  createKafkaTopic(): void {
    if (!this.newKafkaTopic.name.trim()) return;
    const payload = {
      name: this.newKafkaTopic.name,
      partitions: this.newKafkaTopic.partitions,
      replicationFactor: this.newKafkaTopic.replicationFactor,
      retentionMs: this.newKafkaTopic.retentionMs,
      cleanupPolicy: this.newKafkaTopic.cleanupPolicy,
      ...(this.newKafkaTopic.retentionBytes?.trim() ? { retentionBytes: this.newKafkaTopic.retentionBytes.trim() } : {})
    };
    this.http.post(`${environment.apiConfig.uri}/admin/kafka/topics`, payload).subscribe({
      next: () => {
        this.notificationMsg = `Tópico Kafka '${this.newKafkaTopic.name}' creado vía AdminClient.`;
        this.newKafkaTopic.name = '';
        this.loadKafkaData();
      },
      error: err => alert('Error al crear tópico: ' + (err.error?.error || err.message))
    });
  }

  updateKafkaTopicRetention(topicName: string): void {
    const newRetention = prompt(`Nuevo retention.ms para '${topicName}' (ej: 86400000 = 24h, 604800000 = 7d):`, '86400000');
    if (!newRetention) return;
    const newRetentionBytes = prompt(`Nuevo retention.bytes para '${topicName}' (opcional, ej: 52428800 = 50MB; Cancelar/vacío para mantener actual):`, '52428800');
    const payload: { retentionMs: string; retentionBytes?: string } = { retentionMs: newRetention };
    if (newRetentionBytes && newRetentionBytes.trim()) {
      payload.retentionBytes = newRetentionBytes.trim();
    }
    this.http.put(`${environment.apiConfig.uri}/admin/kafka/topics/${topicName}/config`, payload).subscribe({
      next: () => {
        this.notificationMsg = `Retención de '${topicName}' actualizada (${newRetention} ms${payload.retentionBytes ? `, ${payload.retentionBytes} bytes` : ''}).`;
        this.loadKafkaData();
      },
      error: err => alert('Error al actualizar configuración: ' + (err.error?.error || err.message))
    });
  }

  deleteKafkaTopic(topicName: string): void {
    if (!confirm(`¿Seguro que deseas eliminar el tópico '${topicName}'?`)) return;
    this.http.delete(`${environment.apiConfig.uri}/admin/kafka/topics/${topicName}`).subscribe({
      next: () => {
        this.notificationMsg = `Tópico '${topicName}' eliminado.`;
        this.loadKafkaData();
      },
      error: err => alert('Error al eliminar tópico: ' + (err.error?.error || err.message))
    });
  }

  simulateKafkaEvent(simulateError: boolean): void {
    this.isSimulatingKafka = true;
    this.http.post(`${environment.apiConfig.uri}/admin/kafka/simulate`, {
      simulateError,
      orderId: Math.floor(Math.random() * 900) + 100
    }).subscribe({
      next: (res: any) => {
        this.notificationMsg = res.message;
        this.isSimulatingKafka = false;
        setTimeout(() => this.loadKafkaData(), 1500);
      },
      error: err => {
        alert('Error simulando evento Kafka: ' + (err.error?.error || err.message));
        this.isSimulatingKafka = false;
      }
    });
  }

  runKafkaLoadTest(): void {
    this.isSimulatingKafka = true;
    this.http.post(`${environment.apiConfig.uri}/admin/kafka/load-test`, {
      count: 500,
      fixedKey: false
    }).subscribe({
      next: (res: any) => {
        const throughput = res?.throughputMsgSec ?? 'N/A';
        const prefix = res?.message ? `${res.message} · ` : '';
        this.notificationMsg = `${prefix}Prueba de carga (500 eventos): throughputMsgSec = ${throughput} msg/s`;
        this.isSimulatingKafka = false;
        setTimeout(() => this.loadKafkaData(), 1500);
      },
      error: err => {
        alert('Error ejecutando prueba de carga Kafka: ' + (err.error?.error || err.message));
        this.isSimulatingKafka = false;
      }
    });
  }

  reprocessKafkaDlt(): void {
    this.isSimulatingKafka = true;
    this.http.post(`${environment.apiConfig.uri}/admin/kafka/dlt/reprocess`, {}).subscribe({
      next: (res: any) => {
        this.notificationMsg = res?.message || 'Mensajes DLT reprocesados correctamente.';
        this.isSimulatingKafka = false;
        this.loadKafkaData();
      },
      error: err => {
        alert('Error reprocesando mensajes DLT: ' + (err.error?.error || err.message));
        this.isSimulatingKafka = false;
      }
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
