import { cn } from '@/lib/utils'
import {
  Table as ShadcnTable,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

// Región enfocable con nombre: una tabla ancha se desplaza dentro de su contenedor, no desborda la página.
export function Table({ label, className, children }) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <ShadcnTable className={cn('text-sm', className)}>{children}</ShadcnTable>
    </div>
  )
}

// Estilo común del encabezado de tabla de la app.
export const THEAD_CLASS = 'bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground'

// Celdas con alineación numérica: Th/Td usan los primitivos de Shadcn y añaden alineación y espaciado.
export function Th({ align = 'left', className, ...props }) {
  return <TableHead className={cn('h-auto px-4 py-2.5', align === 'right' && 'text-right', className)} {...props} />
}

export function Td({ align = 'left', className, ...props }) {
  return (
    <TableCell
      className={cn('px-4 py-2.5', align === 'right' && 'text-right tabular-nums', className)}
      {...props}
    />
  )
}

export function TRow(props) {
  return <TableRow {...props} />
}

export { TableBody, TableCaption, TableFooter, TableHeader }
