import { useCallback, useEffect, useState } from 'react'
import * as authApi from '@/api/auth'
import { TOKEN_KEY } from '@/api/client'
import { AuthContext } from './authStore'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)))

  // Al recargar la página, recuperar el usuario con el token guardado.
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return
    authApi
      .fetchMe()
      .then(setUser)
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setLoading(false))
  }, [])

  const signIn = useCallback(async (email, password) => {
    const me = await authApi.login(email, password)
    setUser(me)
    return me
  }, [])

  const signOut = useCallback(async () => {
    await authApi.logout().catch(() => {})
    setUser(null)
  }, [])

  // Solo limpia la sesión local, sin llamar a la API (p. ej. tras restaurar una BD, el token ya no existe).
  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    setUser(null)
  }, [])

  // Se verifica por permiso (lo mismo que valida el backend), no por nombre de rol.
  const hasPermission = useCallback(
    (permission) => Boolean(user?.permissions?.includes(permission)),
    [user],
  )

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signOut, clearSession, hasPermission }}>
      {children}
    </AuthContext.Provider>
  )
}
