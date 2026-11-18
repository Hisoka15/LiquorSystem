import { cn } from '@/lib/utils'

export function Skeleton({ className }) {
  return <div aria-hidden="true" className={cn('animate-pulse rounded-md bg-muted motion-reduce:animate-none', className)} />
}

// Filas de carga con la forma de la tabla. El texto oculto avisa a lectores de pantalla.
export function TableRowsSkeleton({ rows = 5, cols }) {
  return Array.from({ length: rows }, (_, r) => (
    <tr key={r} className="border-b border-border last:border-0">
      {Array.from({ length: cols }, (_, c) => (
        <td key={c} className="px-4 py-3">
          {r === 0 && c === 0 && <span className="sr-only">Cargando datos…</span>}
          <Skeleton className="h-4 w-full max-w-32" />
        </td>
      ))}
    </tr>
  ))
}
