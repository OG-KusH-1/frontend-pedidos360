import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ORDER_STATES, Order, Product } from '../../../../core/models';
import { ComandaService } from '../../../../core/services/comanda.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { OrdersService } from '../../../../core/services/orders.service';
import { ProductsService } from '../../../../core/services/products.service';
import { getOrderBadge } from '../../../../shared/utils/order-badge';

@Component({
  selector: 'app-orders-tab',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './orders.component.html',
  styleUrls: ['./orders.component.scss'],
})
export class OrdersTabComponent {
  readonly getOrderBadge = getOrderBadge;

  selectedCategory = 'TODOS';
  comandaSearchTerm = '';
  isCreatingOrder = false;

  // Edicion inline de pedidos (PUT /orders/{id})
  readonly orderStates = ORDER_STATES;
  editingId: number | null = null;
  editForm = { descripcion: '', estado: '' };
  isSavingEdit = false;

  constructor(
    public ordersSvc: OrdersService,
    public productsSvc: ProductsService,
    public comanda: ComandaService,
    private notifications: NotificationService
  ) {}

  getAvailableCategories(): string[] {
    const cats = new Set<string>();
    this.productsSvc.products.forEach(p => {
      if (p.categoria) cats.add(p.categoria);
    });
    return ['TODOS', ...Array.from(cats)];
  }

  getComandaCatalog(): Product[] {
    return this.productsSvc.products.filter(p => {
      const matchCat = this.selectedCategory === 'TODOS' ||
        (p.categoria && p.categoria.toLowerCase() === this.selectedCategory.toLowerCase());
      const term = this.comandaSearchTerm.trim().toLowerCase();
      const matchSearch = !term ||
        p.nombre.toLowerCase().includes(term) ||
        (p.descripcion && p.descripcion.toLowerCase().includes(term));
      return matchCat && matchSearch;
    });
  }

  confirmarComanda(): void {
    if (this.comanda.items.length === 0) return;
    this.isCreatingOrder = true;
    const total = this.comanda.total();

    this.ordersSvc.create(this.comanda.buildDescripcion()).subscribe({
      next: created => {
        this.notifications.info(`¡Pedido #${created.id} generado exitosamente en Oracle DB por $${total.toLocaleString('es-CL')}! Puedes aceptarlo abajo para disparar RabbitMQ.`);
        this.comanda.clear();
        this.isCreatingOrder = false;
      },
      error: err => {
        this.notifications.error('Error al crear pedido en backend', err);
        this.isCreatingOrder = false;
      },
    });
  }

  startEdit(order: Order): void {
    this.editingId = order.id;
    this.editForm = { descripcion: order.descripcion, estado: order.estado };
  }

  cancelEdit(): void {
    this.editingId = null;
  }

  saveEdit(order: Order): void {
    const body = { descripcion: this.editForm.descripcion.trim(), estado: this.editForm.estado };
    if (!body.descripcion) return;
    this.isSavingEdit = true;
    this.ordersSvc.update(order.id, body).subscribe({
      next: updated => {
        order.descripcion = updated?.descripcion ?? body.descripcion;
        order.estado = updated?.estado ?? body.estado;
        this.notifications.info(`Pedido #${order.id} actualizado correctamente.`);
        this.isSavingEdit = false;
        this.editingId = null;
      },
      error: err => {
        this.notifications.error(`Error al editar el pedido #${order.id}`, err);
        this.isSavingEdit = false;
      },
    });
  }

  deleteOrder(order: Order): void {
    if (!confirm(`¿Seguro que deseas eliminar el pedido #${order.id}? Esta acción no se puede deshacer.`)) return;
    this.ordersSvc.remove(order.id).subscribe({
      next: () => {
        this.ordersSvc.orders = this.ordersSvc.orders.filter(o => o.id !== order.id);
        this.notifications.info(`Pedido #${order.id} eliminado.`);
      },
      error: err => this.notifications.error(`Error al eliminar el pedido #${order.id}`, err),
    });
  }
}
