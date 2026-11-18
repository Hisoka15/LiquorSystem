import { api } from './client'

// Kárdex: filtros opcionales por producto y tipo ('compra' | 'venta' | 'anulacion').
export const getInventoryMovements = (params = {}) =>
  api.get('/inventory-movements', { params }).then((r) => r.data.data)
