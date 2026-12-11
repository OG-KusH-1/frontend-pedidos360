import { Component, EventEmitter, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Product } from '../../../../core/models';
import { ComandaService } from '../../../../core/services/comanda.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { ProductsService } from '../../../../core/services/products.service';

@Component({
  selector: 'app-catalog-tab',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './catalog.component.html',
  styleUrls: ['./catalog.component.scss'],
})
export class CatalogTabComponent {
  /** Se emite al agregar un plato a la comanda para saltar al Comandero. */
  @Output() goToOrders = new EventEmitter<void>();

  productFilter = '';
  showNewProductForm = false;
  newProduct: Partial<Product> = this.emptyProduct();

  constructor(
    public productsSvc: ProductsService,
    private comanda: ComandaService,
    private notifications: NotificationService
  ) {}

  private emptyProduct(): Partial<Product> {
    return { nombre: '', descripcion: '', precio: 0, stock: 15, categoria: 'Comida', estado: 'ACTIVO' };
  }

  filteredProducts(): Product[] {
    if (!this.productFilter.trim()) return this.productsSvc.products;
    const term = this.productFilter.toLowerCase();
    return this.productsSvc.products.filter(p =>
      p.nombre.toLowerCase().includes(term) ||
      (p.categoria && p.categoria.toLowerCase().includes(term))
    );
  }

  saveProduct(): void {
    if (!this.newProduct.nombre || !this.newProduct.precio) return;
    this.productsSvc.create(this.newProduct).subscribe({
      next: created => {
        this.productsSvc.products.unshift(created);
        this.notifications.info(`Plato '${created.nombre}' agregado al catálogo con éxito.`);
        this.showNewProductForm = false;
        this.newProduct = this.emptyProduct();
      },
      error: err => this.notifications.error('Error al guardar producto', err),
    });
  }

  adjustStock(product: Product, delta: number): void {
    const newStock = Math.max(0, product.stock + delta);
    this.productsSvc.update(product, newStock).subscribe({
      next: updated => {
        product.stock = updated.stock;
        this.notifications.info(`Stock de '${product.nombre}' actualizado a ${updated.stock} unidades.`);
      },
      error: () => {
        product.stock = newStock;
        this.notifications.info(`Stock de '${product.nombre}' actualizado a ${newStock} unidades (local).`);
      },
    });
  }

  addToComanda(product: Product): void {
    this.comanda.add(product);
    this.goToOrders.emit();
  }
}
