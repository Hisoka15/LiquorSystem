import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useEffect, useMemo, useState } from 'react'
import { errorMessage } from '@/api/errors'
import { getProducts } from '@/api/products'
import { getSales } from '@/api/sales'
import { BarList, ColumnChart, StackedBar } from '@/components/charts'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton, TableRowsSkeleton } from '@/components/ui/skeleton'
import { Table, TRow, Td, Th, THEAD_CLASS } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { BarChart3 } from 'lucide-react'
import { useAuth } from '@/context/authStore'
import { LOW_STOCK, money, stockOf, toISODate } from '@/lib/format'

const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
const CURRENT_YEAR = new Date().getFullYear()
// Filtro seleccionado: tinte azul suave, sin bloque sólido, para no competir con la acción principal.
const ACTIVE_BTN = 'border-blue-200 bg-blue-50 font-medium text-blue-700 hover:bg-blue-100'

// Variación respecto al periodo anterior. Se muestra '—' cuando no es comparable:
// el anterior no tiene ventas (no hay base) o el actual no tiene transacciones (no es una caída medible).
const variation = (current, previous) => {
  if (!previous || previous.total === 0 || current.count === 0) return '—'
  const pct = ((current.total - previous.total) / previous.total) * 100
  return `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`
}

// Verde para subas, rojo para caídas, gris si no es comparable.
const variationClass = (v) => (v.startsWith('+') ? 'text-emerald-700' : v.startsWith('-') ? 'text-red-700' : 'text-muted-foreground')

export function DashboardPage() {
  const { hasPermission } = useAuth()
  const [products, setProducts] = useState([])
  const [sales, setSales] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [mode, setMode] = useState('mes') // 'mes' | 'anio'
  const [year, setYear] = useState(CURRENT_YEAR)

  useEffect(() => {
    Promise.all([
      hasPermission('products.view') ? getProducts() : [],
      hasPermission('sales.view') ? getSales() : [],
    ])
      .then(([p, s]) => {
        setProducts(p)
        setSales(s.filter((x) => x.status !== 'anulada')) // las anuladas no suman a estadísticas
      })
      .catch((err) => setError(errorMessage(err, 'No se pudieron cargar las estadísticas.')))
      .finally(() => setLoading(false))
  }, [hasPermission])

  // Años con ventas (más el año en curso), del más reciente al más antiguo.
  const years = useMemo(() => {
    const set = new Set([CURRENT_YEAR, ...sales.map((s) => Number(s.date_bill.slice(0, 4)))])
    return [...set].sort((a, b) => b - a)
  }, [sales])

  // Serie del gráfico: 12 meses del año elegido, o un total por cada año con ventas.
  const series = useMemo(() => {
    if (mode === 'mes') {
      const rows = MONTHS.map((label) => ({ label, total: 0, count: 0 }))
      sales.forEach((s) => {
        const [y, m] = s.date_bill.split('-').map(Number)
        if (y === year) {
          rows[m - 1].total += Number(s.total)
          rows[m - 1].count += 1
        }
      })
      return rows
    }
    const byYear = {}
    sales.forEach((s) => {
      const label = s.date_bill.slice(0, 4)
      byYear[label] ??= { label, total: 0, count: 0 }
      byYear[label].total += Number(s.total)
      byYear[label].count += 1
    })
    return Object.values(byYear).sort((a, b) => a.label.localeCompare(b.label))
  }, [sales, mode, year])

  const seriesTotal = series.reduce((sum, r) => sum + r.total, 0)
  const seriesCount = series.reduce((sum, r) => sum + r.count, 0)

  // Últimos 7 días
  const ventasDias = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = new Date()
        d.setDate(d.getDate() - (6 - i))
        const key = toISODate(d)
        const total = sales.filter((s) => s.date_bill === key).reduce((sum, s) => sum + Number(s.total), 0)
        return { label: d.toLocaleDateString('es-NI', { weekday: 'short', day: 'numeric' }), value: total, display: money(total) }
      }),
    [sales],
  )

  const inventario = useMemo(() => {
    const active = products.filter((p) => p.status)
    return [
      { label: 'Stock disponible', value: active.filter((p) => stockOf(p) > LOW_STOCK).length, className: 'bg-emerald-600' },
      { label: 'Stock bajo', value: active.filter((p) => stockOf(p) > 0 && stockOf(p) <= LOW_STOCK).length, className: 'bg-amber-500' },
      { label: 'Agotado', value: active.filter((p) => stockOf(p) === 0).length, className: 'bg-destructive' },
    ]
  }, [products])

  const porCajero = useMemo(
    () =>
      Object.values(
        sales.reduce((acc, s) => {
          const name = s.user?.name ?? 'Sin nombre'
          acc[name] ??= { label: name, count: 0, total: 0 }
          acc[name].count += 1
          acc[name].total += Number(s.total)
          return acc
        }, {}),
      )
        .sort((a, b) => b.total - a.total)
        .map((c) => ({ label: c.label, value: c.total, display: `${c.count} venta(s) · ${money(c.total)}` })),
    [sales],
  )

  const periodLabel = mode === 'mes' ? `Ventas por mes · ${year}` : 'Ventas por año'

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Estadísticas" description="Comportamiento de ventas e inventario en el tiempo." />

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>{periodLabel}</CardTitle>
              <CardDescription>Total vendido en el periodo · {money(seriesTotal)}</CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" className={mode === 'mes' ? ACTIVE_BTN : ''} aria-pressed={mode === 'mes'} onClick={() => setMode('mes')}>Por mes</Button>
              <Button variant="outline" className={mode === 'anio' ? ACTIVE_BTN : ''} aria-pressed={mode === 'anio'} onClick={() => setMode('anio')}>Por año</Button>
              {mode === 'mes' && (
                <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
                  <SelectTrigger aria-label="Año">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {years.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {loading ? (
            <Skeleton className="h-48 w-full" />
          ) : seriesTotal === 0 ? (
            <EmptyState icon={BarChart3} title="Sin ventas en este periodo" description="Cambia el año o el modo de vista para ver otros datos." />
          ) : (
            <ColumnChart data={series.map((r) => ({ label: r.label, value: r.total, display: money(r.total) }))} />
          )}

          <Table label={periodLabel}>
            <thead className={THEAD_CLASS}>
              <tr>
                <Th>Periodo</Th>
                <Th align="right">Transacciones</Th>
                <Th align="right">Total</Th>
                <Th align="right">Vs. anterior</Th>
              </tr>
            </thead>
            <tbody>
              {loading && <TableRowsSkeleton rows={4} cols={4} />}
              {!loading && series.map((r, i) => {
                const v = i === 0 ? '—' : variation(r, series[i - 1])
                return (
                  <TRow key={r.label}>
                    <Td>{r.label}</Td>
                    <Td align="right">{r.count}</Td>
                    <Td align="right">{money(r.total)}</Td>
                    <Td align="right" className={variationClass(v)}>{v}</Td>
                  </TRow>
                )
              })}
            </tbody>
            <tfoot className="border-t border-border bg-muted/60 font-semibold">
              <tr>
                <Td>{mode === 'mes' ? `Total anual ${year}` : 'Total general'}</Td>
                <Td align="right">{seriesCount}</Td>
                <Td align="right">{money(seriesTotal)}</Td>
                <Td />
              </tr>
            </tfoot>
          </Table>
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Últimos 7 días</CardTitle>
            <CardDescription>Total vendido por día</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? <Skeleton className="h-48 w-full" /> : <ColumnChart data={ventasDias} />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Distribución del inventario</CardTitle>
            <CardDescription>Productos activos por nivel de stock</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? <Skeleton className="h-24 w-full" /> : <StackedBar segments={inventario} />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Ventas por cajero</CardTitle>
            <CardDescription>Ventas registradas por usuario</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-24 w-full" />
            ) : porCajero.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Sin ventas registradas.</p>
            ) : (
              <BarList data={porCajero} />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
