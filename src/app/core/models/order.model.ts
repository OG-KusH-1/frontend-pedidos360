export interface Order {
  id: number;
  descripcion: string;
  estado: string;
  fechaCreacion?: string;
}

export interface OrderUpdateRequest {
  descripcion: string;
  estado: string;
}

export const ORDER_STATES = ['CREADO', 'PENDIENTE', 'ACEPTADO', 'EN_PROCESO', 'COMPLETADO', 'CANCELADO'] as const;
