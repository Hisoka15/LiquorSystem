const numberFormat = new Intl.NumberFormat('es-NI', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

// Montos en córdobas con separador de miles: C$ 6,460.00. Sin valor (null/undefined) → '—'.
export const money = (n) => (n == null ? '—' : `C$ ${numberFormat.format(Number(n))}`)

export const stockOf = (product) => product.inventories?.[0]?.stock ?? 0

// Fecha local en formato YYYY-MM-DD (toISOString usa UTC y adelanta el día de noche en Nicaragua).
export const toISODate = (d) => {
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const todayISO = () => toISODate(new Date())

// Fecha de hace n días y primer día del mes actual (para filtros rápidos).
export const isoDaysAgo = (n) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return toISODate(d)
}

export const monthStartISO = () => {
  const d = new Date()
  d.setDate(1)
  return toISODate(d)
}

export const formatBytes = (bytes) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${(bytes / 1024).toFixed(1)} KB`

// Mismo umbral que PurchaseController (stock <= 5 = nivel bajo).
export const LOW_STOCK = 5
