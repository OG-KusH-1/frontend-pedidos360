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
