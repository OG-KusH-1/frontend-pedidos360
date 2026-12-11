const BADGES: Record<string, string> = {
  CREADO:      'badge badge-default',
  PENDIENTE:   'badge badge-pendiente',
  ACEPTADO:    'badge badge-en_proceso',
  EN_PROCESO:  'badge badge-en_proceso',
  COMPLETADO:  'badge badge-completado',
  CANCELADO:   'badge badge-cancelado',
};

/** Clases CSS del badge segun el estado del pedido. */
export function getOrderBadge(estado: string): string {
  return BADGES[estado?.toUpperCase()] ?? 'badge badge-default';
}
