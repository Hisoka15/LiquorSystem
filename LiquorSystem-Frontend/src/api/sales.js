import { api } from './client'

export const getSales = () => api.get('/sales').then((r) => r.data.data)

// El precio lo fija el servidor; solo se envían producto y cantidad.
export const createSale = (payload) => api.post('/sales', payload).then((r) => r.data.data)

// Solo para ventas completadas; el servidor devuelve el stock y registra el movimiento de anulación.
export const cancelSale = (id) => api.patch(`/sales/${id}/cancel`).then((r) => r.data)
