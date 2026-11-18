import { api } from './client'

export const getPurchases = () => api.get('/purchases').then((r) => r.data.data)

// Devuelve { data, warnings }: warnings trae avisos de stock bajo.
export const createPurchase = (payload) => api.post('/purchases', payload).then((r) => r.data)
