import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ClipboardList, FileSpreadsheet, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { errorMessage } from '@/api/errors'
import { getInventoryMovements } from '@/api/inventory'
import { getProducts } from '@/api/products'
import { PageHeader } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { FilterChips } from '@/components/ui/chips'
import { TableRowsSkeleton } from '@/components/ui/skeleton'
import { Table, TRow, Td, Th, THEAD_CLASS } from '@/components/ui/data-table'
import { exportToExcel } from '@/lib/excel'

const ALL = '__todos__' // centinela: Radix Select no admite value=""

// Tipo de movimiento del backend → etiqueta y color del badge.
const TYPES = {
  compra: { label: 'Entrada (Compra)', variant: 'success' },
  venta: { label: 'Salida (Venta)', variant: 'warning' },
  anulacion: { label: 'Anulación', variant: 'destructive' },
  baja: { label: 'Baja de producto', variant: 'neutral' },
  creacion: { label: 'Producto nuevo', variant: 'info' },
}

const TYPE_FILTERS = [
  { value: 'all', label: 'Todos' },
  { value: 'compra', label: 'Entradas' },
  { value: 'venta', label: 'Salidas' },
  { value: 'anulacion', label: 'Anulaciones' },
  { value: 'baja', label: 'Bajas' },
  { value: 'creacion', label: 'Altas' },
]

export function KardexPage() {
  const [movements, setMovements] = useState([])
  const [products, setProducts] = useState([])
  const [productId, setProductId] = useState(ALL)
  const [type, setType] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    getProducts().then(setProducts).catch(() => {}) // el filtro de producto es opcional: si falla, queda en "Todos"
  }, [])

  // Cada cambio de filtro vuelve a pedir al servidor el kárdex filtrado.
  useEffect(() => {
    const params = {}
    if (productId !== ALL) params.product_id = productId
    if (type !== 'all') params.type = type
    getInventoryMovements(params)
      .then(setMovements)
      .catch((err) => setError(errorMessage(err, 'No se pudo cargar el kárdex.')))
      .finally(() => setLoading(false))
  }, [productId, type])

  const exportExcel = () =>
    exportToExcel(
      movements.map((m) => ({
        Fecha: new Date(m.date).toLocaleString('es-NI'),
        Producto: m.inventory?.product?.name ?? '',
        Movimiento: TYPES[m.type]?.label ?? m.type,
        Cantidad: m.quantity,
        Disponible: m.available,
        Usuario: m.user?.name ?? '',
        Descripción: m.description ?? '',
      })),
      'kardex.xlsx',
      'Kardex',
    )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Kardex"
        description="Historial de entradas, salidas y anulaciones de cada producto, del más reciente al más antiguo."
        actions={
          <Button variant="outline" onClick={exportExcel} disabled={movements.length === 0}>
            <FileSpreadsheet className="size-4" aria-hidden="true" /> Exportar Excel (.xlsx)
          </Button>
        }
      />

      <Card>
        <CardHeader className="gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Producto</span>
              <Select value={productId} onValueChange={setProductId}>
                <SelectTrigger className="w-72" aria-label="Filtrar por producto">
                  <Search className="size-4 text-muted-foreground" aria-hidden="true" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>Todos los productos</SelectItem>
                  {products.map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.code} · {p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <FilterChips label="Tipo de movimiento" options={TYPE_FILTERS} value={type} onChange={setType} />
        </CardHeader>

        <CardContent className="p-0">
          {error && <p role="alert" className="p-6 text-sm text-destructive">{error}</p>}
          {!error && (
            <Table label="Movimientos de inventario">
              <thead className={THEAD_CLASS}>
                <tr>
                  <Th>Fecha</Th>
                  <Th>Producto</Th>
                  <Th>Movimiento</Th>
                  <Th align="right">Cantidad</Th>
                  <Th align="right">Disponible</Th>
                  <Th>Usuario</Th>
                  <Th>Descripción</Th>
                </tr>
              </thead>
              <tbody>
                {loading && <TableRowsSkeleton rows={5} cols={7} />}
                {!loading && movements.length === 0 && (
                  <tr>
                    <td colSpan={7}>
                      <EmptyState
                        icon={ClipboardList}
                        title="Sin movimientos"
                        description="Las compras, ventas y anulaciones aparecerán aquí cuando se registren."
                      />
                    </td>
                  </tr>
                )}
                {!loading && movements.map((m) => (
                  <TRow key={m.id}>
                    <Td className="whitespace-nowrap">{new Date(m.date).toLocaleString('es-NI')}</Td>
                    <Td className="font-medium">{m.inventory?.product?.name ?? '—'}</Td>
                    <Td>
                      <Badge variant={TYPES[m.type]?.variant ?? 'neutral'}>{TYPES[m.type]?.label ?? m.type}</Badge>
                    </Td>
                    <Td align="right">{m.quantity}</Td>
                    <Td align="right">{m.available}</Td>
                    <Td>{m.user?.name ?? '—'}</Td>
                    <Td className="text-muted-foreground">{m.description ?? '—'}</Td>
                  </TRow>
                ))}
              </tbody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
