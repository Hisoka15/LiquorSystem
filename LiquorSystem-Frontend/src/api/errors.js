// Laravel responde 422 como { message, errors: { campo: [msg] } }.
// Se prefiere el primer error de validación; si no hay, el mensaje general.
export function errorMessage(err, fallback) {
  const data = err.response?.data
  const first = data?.errors && Object.values(data.errors)[0]?.[0]
  return first ?? data?.message ?? fallback
}

export function fieldErrors(err) {
  return Object.fromEntries(
    Object.entries(err.response?.data?.errors ?? {}).map(([field, msgs]) => [field, msgs[0]]),
  )
}
