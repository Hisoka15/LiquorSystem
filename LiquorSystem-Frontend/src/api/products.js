import { api } from './client'

// Cada respuesta del backend viene como { success, data, message }.
export const getProducts = () => api.get('/products').then((r) => r.data.data)

export const createProduct = (payload) => api.post('/products', payload).then((r) => r.data.data)

export const updateProduct = (id, payload) =>
  api.put(`/products/${id}`, payload).then((r) => r.data.data)

export const deleteProduct = (id) => api.delete(`/products/${id}`)
