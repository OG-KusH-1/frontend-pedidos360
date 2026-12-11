import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Product } from '../models';

/** Acceso HTTP a /productos + estado compartido (catalogo). */
@Injectable({ providedIn: 'root' })
export class ProductsService {
  private readonly baseUrl = `${environment.apiConfig.uri}/productos`;

  products: Product[] = [];
  isLoading = false;
  error = '';

  constructor(private http: HttpClient) {}

  load(): void {
    this.isLoading = true;
    this.error = '';
    this.http.get<Product[]>(this.baseUrl).subscribe({
      next: data => {
        this.products = data && data.length > 0 ? data : this.getDefaultProducts();
        this.isLoading = false;
      },
      error: () => {
        // Microservicio iniciando o BD vacia: se usa el menu gastronomico inicial
        this.products = this.getDefaultProducts();
        this.isLoading = false;
      },
    });
  }

  create(product: Partial<Product>): Observable<Product> {
    return this.http.post<Product>(this.baseUrl, product);
  }

  update(product: Product, stock: number): Observable<Product> {
    return this.http.put<Product>(`${this.baseUrl}/${product.id}`, {
      nombre: product.nombre,
      descripcion: product.descripcion,
      precio: product.precio,
      stock,
      categoria: product.categoria,
      estado: product.estado,
    });
  }

  calculateInventoryValue(): number {
    return this.products.reduce((acc, p) => acc + ((p.precio || 0) * (p.stock || 0)), 0);
  }

  getIcon(product: Product): string {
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
}
