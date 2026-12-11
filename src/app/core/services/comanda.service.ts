import { Injectable } from '@angular/core';
import { ComandaItem, Product } from '../models';
import { NotificationService } from './notification.service';

/** Estado del ticket de comanda (POS). Persiste al cambiar de pestana. */
@Injectable({ providedIn: 'root' })
export class ComandaService {
  items: ComandaItem[] = [];
  selectedMesa = 'Mesa 1';
  readonly mesasDisponibles: string[] = ['Mesa 1', 'Mesa 2', 'Mesa 3', 'Mesa 4', 'Mesa 5', 'Barra Principal', 'Terraza', 'Delivery / Despacho', 'Para Llevar'];
  clienteNombre = '';
  notas = '';

  constructor(private notifications: NotificationService) {}

  qtyOf(product: Product): number {
    const item = this.items.find(i => i.product.id === product.id);
    return item ? item.cantidad : 0;
  }

  add(product: Product): void {
    const item = this.items.find(i => i.product.id === product.id);
    if (item) {
      item.cantidad++;
    } else {
      this.items.push({ product, cantidad: 1 });
    }
    this.notifications.info(`✓ "${product.nombre}" añadido al ticket de comanda.`);
  }

  increase(item: ComandaItem): void {
    item.cantidad++;
  }

  decrease(item: ComandaItem): void {
    if (item.cantidad > 1) {
      item.cantidad--;
    } else {
      this.remove(item);
    }
  }

  remove(item: ComandaItem): void {
    this.items = this.items.filter(i => i.product.id !== item.product.id);
  }

  clear(): void {
    this.items = [];
    this.notas = '';
  }

  total(): number {
    return this.items.reduce((acc, i) => acc + (i.product.precio * i.cantidad), 0);
  }

  count(): number {
    return this.items.reduce((acc, i) => acc + i.cantidad, 0);
  }

  /** Descripcion legible que se envia como detalle del pedido. */
  buildDescripcion(): string {
    const itemsResumen = this.items
      .map(i => `${i.cantidad}x ${i.product.nombre} ($${(i.product.precio * i.cantidad).toLocaleString('es-CL')})`)
      .join(', ');
    const mesaTag = `[${this.selectedMesa}]`;
    const clienteTag = this.clienteNombre.trim() ? ` (Cliente: ${this.clienteNombre.trim()})` : '';
    const totalTag = ` | Total: $${this.total().toLocaleString('es-CL')}`;
    const notasTag = this.notas.trim() ? ` | Obs: ${this.notas.trim()}` : '';
    return `${mesaTag}${clienteTag} ${itemsResumen}${totalTag}${notasTag}`.trim();
  }
}
