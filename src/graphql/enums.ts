/**
 * Única traducción entre los enums del esquema y los valores que guarda la
 * base desde el TP4. La usan el mapa de resolvers y codegen.ts: los resolvers
 * y los servicios sólo ven los valores internos.
 */
export const ENUMS = {
  TipoProducto: {
    EXPRESO: 'espresso',
    FILTRADO: 'filtrado',
    PASTELERIA: 'pasteleria',
  },
  EstadoPedido: {
    PENDIENTE: 'abierto',
    EN_PREPARACION: 'preparando',
    LISTO: 'listo',
    ENTREGADO: 'entregado',
    CANCELADO: 'cancelado',
  },
  Rol: {
    ADMIN: 'admin',
    BARISTA: 'barista',
    MOZO: 'mozo',
    CLIENTE: 'cliente',
  },
} as const;
