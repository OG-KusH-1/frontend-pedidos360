import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Product } from '../../../../core/models';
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
}
