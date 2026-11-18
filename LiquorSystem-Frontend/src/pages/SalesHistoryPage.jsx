import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Ban, Download, FileSpreadsheet, Printer, Receipt as ReceiptIcon, Eye } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { errorMessage } from '@/api/errors'
import { cancelSale, getSales } from '@/api/sales'
import { PrintableReceipt, ReceiptBody } from '@/components/receipt'
import { PageHeader } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { FilterChips } from '@/components/ui/chips'
import { Input } from '@/components/ui/input'
import { TableRowsSkeleton } from '@/components/ui/skeleton'
import { Table, TRow, Td, Th, THEAD_CLASS } from '@/components/ui/data-table'
import { useAuth } from '@/context/authStore'
import { useFeedback } from '@/context/feedbackStore'
import { exportToExcel } from '@/lib/excel'
import { downloadCsv } from '@/lib/download'
import { isoDaysAgo, money, monthStartISO, todayISO } from '@/lib/format'

const ALL = '__todos__' // centinela: Radix Select no admite value=""

// Atajos de fecha: cada uno define el rango [desde, hasta].
const presets = () => {
  const today = todayISO()
  return [
    { value: 'hoy', label: 'Hoy', from: today, to: today },
    { value: '7d', label: 'Últimos 7 días', from: isoDaysAgo(6), to: today },
    { value: 'mes', label: 'Este mes', from: monthStartISO(), to: today },
    { value: 'todas', label: 'Todas', from: '', to: '' },
  ]
}

const isCancelled = (sale) => sale.status === 'anulada'

export function SalesHistoryPage() {
  const { hasPermission } = useAuth()
  const { toast, confirm } = useFeedback()
  const canCancel = hasPermission('sales.cancel')

  const [sales, setSales] = useState([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')

  // Por defecto, las ventas de hoy (YYYY-MM-DD, igual que date_bill en el backend).
  const [from, setFrom] = useState(todayISO)
  const [to, setTo] = useState(todayISO)
  const [cashier, setCashier] = useState(ALL)

  const [selected, setSelected] = useState(null)

  const load = () =>
    getSales()
      .then(setSales)
      .catch((err) => setPageError(errorMessage(err, 'No se pudo cargar el historial de ventas.')))
      .finally(() => setLoading(false))

  useEffect(() => {
    load()
  }, [])

  // Cajeros que aparecen en las ventas registradas, para el filtro.
  const cashiers = useMemo(
    () => [...new Set(sales.map((s) => s.user?.name).filter(Boolean))].sort(),
    [sales],
  )

  // date_bill llega como 'YYYY-MM-DD', así que la comparación de texto ordena por fecha.
  const filtered = useMemo(
    () =>
      sales.filter(
        (s) =>
          (!from || s.date_bill >= from) &&
          (!to || s.date_bill <= to) &&
          (cashier === ALL || s.user?.name === cashier),
      ),
    [sales, from, to, cashier],
  )

  // Las anuladas siguen en la lista, pero no suman al total del periodo.
  const filteredTotal = filtered.filter((s) => !isCancelled(s)).reduce((sum, s) => sum + Number(s.total), 0)
  const hasFilters = from || to || cashier !== ALL

  // El atajo activo es el que coincide con el rango actual; si ninguno, no hay chip marcado.
  const activePreset = presets().find((p) => p.from === from && p.to === to)?.value ?? ''
  const applyPreset = (value) => {
    const p = presets().find((x) => x.value === value)
    setFrom(p.from)
    setTo(p.to)
  }

  const clearFilters = () => {
    setFrom('')
    setTo('')
    setCashier(ALL)
  }

  // Exporta lo que se ve en pantalla: las filas filtradas, con total en formato español (coma decimal).
  const exportCsv = () =>
    downloadCsv(
      `ventas-${from || 'inicio'}-${to || 'fin'}.csv`,
      ['Factura', 'Fecha', 'Cliente', 'Atendido por', 'Total', 'Estado'],
      filtered.map((s) => [`#${s.id}`, s.date_bill, s.client, s.user?.name ?? '', Number(s.total).toFixed(2).replace('.', ','), isCancelled(s) ? 'Anulada' : 'Completada']),
    )

  const exportExcel = () =>
    exportToExcel(
      filtered.map((s) => ({
        Factura: s.id,
        Fecha: s.date_bill,
        Cliente: s.client,
        'Atendido por': s.user?.name ?? '',
        Total: Number(s.total),
        Estado: isCancelled(s) ? 'Anulada' : 'Completada',
      })),
      `ventas-${from || 'inicio'}-${to || 'fin'}.xlsx`,
      'Ventas',
    )

  const handleCancel = async (sale) => {
    const ok = await confirm({
      title: 'Anular venta',
      description: `Se anulará la factura #${sale.id} y su stock volverá al inventario. No se puede deshacer.`,
      confirmText: 'Sí, anular',
      destructive: true,
    })
    if (!ok) return
    try {
      await cancelSale(sale.id)
      toast.success(`Factura #${sale.id} anulada. El stock se devolvió al inventario.`)
      setSelected(null)
      await load()
    } catch (err) {
      toast.error(errorMessage(err, 'No se pudo anular la venta.'))
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Historial de ventas"
        description="Consulta las ventas por fecha o cajero, revisa cada factura y exporta el resultado."
        actions={
          <p className="text-sm tabular-nums">
            <span className="font-medium">{filtered.length}</span> venta(s) · Total <span className="font-medium">{money(filteredTotal)}</span>
          </p>
        }
      />

      <Card>
        <CardHeader className="gap-4">
          <FilterChips label="Rango de fechas" options={presets()} value={activePreset} onChange={applyPreset} />

          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm">
              Desde
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Hasta
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" />
            </label>
            <div className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Cajero</span>
              <Select value={cashier} onValueChange={setCashier}>
                <SelectTrigger className="w-48" aria-label="Cajero">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>Todos</SelectItem>
                  {cashiers.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {hasFilters && (
              <Button variant="outline" onClick={clearFilters}>Limpiar filtros</Button>
            )}
            <div className="ml-auto flex gap-2">
              <Button variant="outline" onClick={exportCsv} disabled={filtered.length === 0}>
                <Download className="size-4" aria-hidden="true" /> Exportar CSV
              </Button>
              <Button variant="outline" onClick={exportExcel} disabled={filtered.length === 0}>
                <FileSpreadsheet className="size-4" aria-hidden="true" /> Exportar Excel (.xlsx)
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {pageError && <p role="alert" className="p-6 text-sm text-destructive">{pageError}</p>}
          {!pageError && (
            <Table label="Ventas registradas">
              <thead className={THEAD_CLASS}>
                <tr>
                  <Th>Factura</Th>
                  <Th>Fecha</Th>
                  <Th>Cliente</Th>
                  <Th>Atendido por</Th>
                  <Th align="right">Total</Th>
                  <Th>Estado</Th>
                  <Th align="right">Acciones</Th>
                </tr>
              </thead>
              <tbody>
                {loading && <TableRowsSkeleton rows={5} cols={7} />}
                {!loading && filtered.length === 0 && (
                  <tr>
                    <td colSpan={7}>
                      {sales.length === 0 ? (
                        <EmptyState icon={ReceiptIcon} title="Aún no hay ventas registradas" description="Las ventas que cobres en el Punto de venta aparecerán aquí." />
                      ) : (
                        <EmptyState
                          icon={ReceiptIcon}
                          title="Ninguna venta coincide"
                          description="Ajusta el rango de fechas o el cajero."
                          action={<Button variant="outline" onClick={clearFilters}>Limpiar filtros</Button>}
                        />
                      )}
                    </td>
                  </tr>
                )}
                {!loading && filtered.map((s) => (
                  <TRow key={s.id} className={isCancelled(s) ? 'text-muted-foreground' : undefined}>
                    <Td className="font-medium tabular-nums">#{s.id}</Td>
                    <Td>{s.date_bill}</Td>
                    <Td>{s.client}</Td>
                    <Td>{s.user?.name ?? '—'}</Td>
                    <Td align="right" className={isCancelled(s) ? 'line-through' : 'font-medium'}>{money(s.total)}</Td>
                    <Td>
                      <Badge variant={isCancelled(s) ? 'destructive' : 'success'}>{isCancelled(s) ? 'Anulada' : 'Completada'}</Badge>
                    </Td>
                    <Td align="right">
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" className="h-8 gap-1 px-2" onClick={() => setSelected(s)} aria-label={`Ver detalle de la factura ${s.id}`}>
                          <Eye className="size-4" aria-hidden="true" /> Ver detalle
                        </Button>
                        {canCancel && !isCancelled(s) && (
                          <Button variant="destructive" className="h-8 gap-1 px-2" onClick={() => handleCancel(s)} aria-label={`Anular la factura ${s.id}`}>
                            <Ban className="size-4" aria-hidden="true" /> Anular
                          </Button>
                        )}
                      </div>
                    </Td>
                  </TRow>
                ))}
              </tbody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-md">
          <DialogTitle>Factura #{selected?.id}</DialogTitle>
          <DialogDescription>Revisa los productos de la venta o reimprime el comprobante.</DialogDescription>
          {selected && (
            <div className="mt-4 flex flex-col gap-4">
              {isCancelled(selected) && <Badge variant="destructive" className="self-start">Anulada: no suma a los totales</Badge>}
              <ReceiptBody sale={selected} />
              <Button className="w-full" onClick={() => window.print()}>
                <Printer className="size-4" aria-hidden="true" /> Reimprimir
              </Button>
              <PrintableReceipt sale={selected} />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
