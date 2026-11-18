import { Badge } from '@/components/ui/badge'
import { LOW_STOCK } from '@/lib/format'

// Estado del stock con color: agotado (rojo), stock bajo (ámbar) o disponible (verde).
export function StockBadge({ stock }) {
  if (stock === 0) return <Badge variant="destructive">Agotado</Badge>
  if (stock <= LOW_STOCK) return <Badge variant="warning">Stock bajo</Badge>
  return <Badge variant="success">Disponible</Badge>
}
