import { api, TOKEN_KEY } from './client'

export async function login(email, password) {
  const { data } = await api.post('/login', { email, password })
  localStorage.setItem(TOKEN_KEY, data.token)
  return data.user
}

export async function logout() {
  try {
    await api.post('/logout')
  } finally {
    localStorage.removeItem(TOKEN_KEY)
  }
}

export async function fetchMe() {
  const { data } = await api.get('/user')
  return data.user
}
