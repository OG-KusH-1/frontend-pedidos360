import { Component, EventEmitter, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { OrdersService } from '../../../../core/services/orders.service';
import { ProductsService } from '../../../../core/services/products.service';
import { getOrderBadge } from '../../../../shared/utils/order-badge';

@Component({
  selector: 'app-kpis-tab',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './kpis.component.html',
})
export class KpisTabComponent {
  @Output() goToOrders = new EventEmitter<void>();

  readonly getOrderBadge = getOrderBadge;

  constructor(public ordersSvc: OrdersService, public productsSvc: ProductsService) {}
}
