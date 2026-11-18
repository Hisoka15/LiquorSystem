import { api } from './client'

export const getBackups = () => api.get('/backups').then((r) => r.data.data)

export const createBackup = () => api.post('/backups').then((r) => r.data.data)

// Devuelve el archivo como Blob (la descarga necesita el token Bearer, así que no es un enlace directo).
export const downloadBackupFile = (name) =>
  api.get(`/backups/${encodeURIComponent(name)}/download`, { responseType: 'blob' }).then((r) => r.data)

// El servidor exige confirm = 'RESTAURAR' y crea antes un respaldo de seguridad.
export const restoreBackup = (name) =>
  api.post(`/backups/${encodeURIComponent(name)}/restore`, { confirm: 'RESTAURAR' }).then((r) => r.data)

export const deleteBackup = (name) => api.delete(`/backups/${encodeURIComponent(name)}`).then((r) => r.data)
