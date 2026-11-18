import { AlertTriangle, CheckCircle2, DollarSign, PackageCheck } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { errorMessage } from '@/api/errors'
import { getProducts } from '@/api/products'
import { getSales } from '@/api/sales'
import { PageHeader } from '@/components/page-header'
import { StockBadge } from '@/components/stock-badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton, TableRowsSkeleton } from '@/components/ui/skeleton'
import { Table, TRow, Td, Th, THEAD_CLASS } from '@/components/ui/data-table'
import { useAuth } from '@/context/authStore'
import { LOW_STOCK, money, stockOf, todayISO } from '@/lib/format'

// Resumen operativo del día: KPIs y alertas de reposición.
export function HomePage() {
  const { user, hasPermission } = useAuth()
  const [products, setProducts] = useState([])
  const [sales, setSales] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([
      hasPermission('products.view') ? getProducts() : [],
      hasPermission('sales.view') ? getSales() : [],
    ])
      .then(([p, s]) => {
        setProducts(p)
        setSales(s.filter((x) => x.status !== 'anulada')) // las anuladas no suman al resumen del día
      })
      .catch((err) => setError(errorMessage(err, 'No se pudieron cargar los datos.')))
      .finally(() => setLoading(false))
  }, [hasPermission])

  const summary = useMemo(() => {
    const today = todayISO()
    const active = products.filter((p) => p.status)
    const low = active.filter((p) => stockOf(p) <= LOW_STOCK).sort((a, b) => stockOf(a) - stockOf(b))
    return {
      salesToday: sales.filter((s) => s.date_bill === today),
      active: active.length,
      low,
      outCount: low.filter((p) => stockOf(p) === 0).length,
    }
  }, [products, sales])

  const salesTotal = summary.salesToday.reduce((sum, s) => sum + Number(s.total), 0)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Inicio"
        description={`Bienvenido, ${user?.name ?? ''}. Este es el resumen operativo de hoy.`}
      />

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryCard
          icon={DollarSign}
          title="Ventas de hoy"
          value={loading ? <Skeleton className="h-8 w-32" /> : money(salesTotal)}
          hint={`${summary.salesToday.length} transacción(es)`}
        />
        <SummaryCard
          icon={AlertTriangle}
          tone="warning"
          title="Stock bajo o agotado"
          value={loading ? <Skeleton className="h-8 w-16" /> : summary.low.length}
          hint={`${summary.outCount} agotado(s) · umbral ≤ ${LOW_STOCK}`}
        />
        <SummaryCard
          icon={PackageCheck}
          title="Productos activos"
          value={loading ? <Skeleton className="h-8 w-16" /> : summary.active}
          hint="en el catálogo"
        />
      </div>

      {hasPermission('products.view') && (
        <Card>
          <CardHeader>
            <CardTitle>Alertas de reposición</CardTitle>
            <CardDescription>Productos activos con stock ≤ {LOW_STOCK}, del más crítico al menos crítico.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table label="Productos con stock bajo" className="min-w-[32rem]">
              <thead className={THEAD_CLASS}>
                <tr>
                  <Th>Código</Th>
                  <Th>Producto</Th>
                  <Th align="right">Stock</Th>
                  <Th>Estado</Th>
                </tr>
              </thead>
              <tbody>
                {loading && <TableRowsSkeleton rows={3} cols={4} />}
                {!loading && summary.low.length === 0 && (
                  <tr>
                    <td colSpan={4}>
                      <EmptyState
                        icon={CheckCircle2}
                        title="Todo el stock está en orden"
                        description={`Ningún producto activo tiene ${LOW_STOCK} unidades o menos.`}
                      />
                    </td>
                  </tr>
                )}
                {summary.low.map((p) => (
                  <TRow key={p.id}>
                    <Td className="text-muted-foreground">{p.code}</Td>
                    <Td className="font-medium">{p.name}</Td>
                    <Td align="right">{stockOf(p)}</Td>
                    <Td><StockBadge stock={stockOf(p)} /></Td>
                  </TRow>
                ))}
              </tbody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function SummaryCard({ icon: Icon, title, value, hint, tone }) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between pb-2">
        <CardDescription>{title}</CardDescription>
        <Icon className={`size-4 ${tone === 'warning' ? 'text-amber-700' : 'text-muted-foreground'}`} aria-hidden="true" />
      </CardHeader>
      <CardContent className="pt-0">
        <div className="text-2xl font-semibold tabular-nums">{value}</div>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  )
}
