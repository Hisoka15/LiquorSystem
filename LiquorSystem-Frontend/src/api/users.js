import { api } from './client'

export const getUsers = () => api.get('/users').then((r) => r.data.data)

export const getRoles = () => api.get('/roles').then((r) => r.data.data)

export const createUser = (payload) => api.post('/users', payload).then((r) => r.data.data)

// PUT exige siempre name y email; password solo se envía si se quiere cambiar.
export const updateUser = (id, payload) => api.put(`/users/${id}`, payload).then((r) => r.data.data)

export const deleteUser = (id) => api.delete(`/users/${id}`)

// Catálogo de permisos y roles con sus permisos actuales (la respuesta trae ambos).
export const getRoleCatalog = () => api.get('/roles').then((r) => r.data)

export const updateRolePermissions = (id, permissions) =>
  api.put(`/roles/${id}`, { permissions }).then((r) => r.data.data)
