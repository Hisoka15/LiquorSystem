import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Eye, FileSpreadsheet, Plus, Trash2, Truck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getProducts } from '@/api/products'
import { createPurchase, getPurchases } from '@/api/purchases'
import { errorMessage, fieldErrors } from '@/api/errors'
import { IconTooltip } from '@/components/icon-tooltip'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { TableRowsSkeleton } from '@/components/ui/skeleton'
import { Table, TRow, Td, Th, THEAD_CLASS } from '@/components/ui/data-table'
import { useAuth } from '@/context/authStore'
import { useFeedback } from '@/context/feedbackStore'
import { exportToExcel } from '@/lib/excel'
import { money, todayISO } from '@/lib/format'

const emptyHeader = () => ({ provider: '', number_bill: '', date_bill: todayISO(), observation: '' })
const emptyLine = () => ({ product_id: '', quantity: 1, price: '', observation: '' })


// Validación espejo de StorePurchaseRequest.
function validate(header, lines) {
  const errors = {}
  if (!header.provider.trim()) errors.provider = 'El proveedor es obligatorio.'
  if (!header.number_bill.trim()) errors.number_bill = 'El número de factura es obligatorio.'
  if (!header.date_bill) errors.date_bill = 'La fecha es obligatoria.'
  if (lines.length === 0) errors.lines = 'Agrega al menos un producto.'
  // ??= conserva el primer error: si no, la última línea sobrescribe a las anteriores.
  lines.forEach((l, i) => {
    if (!l.product_id) errors.lines ??= `Línea ${i + 1}: selecciona un producto.`
    else if (!Number.isInteger(Number(l.quantity)) || Number(l.quantity) < 1)
      errors.lines ??= `Línea ${i + 1}: la cantidad debe ser un entero mayor o igual a 1.`
    else if (l.price === '' || Number(l.price) < 0)
      errors.lines ??= `Línea ${i + 1}: ingresa un costo válido.`
  })
  return errors
}

export function PurchasesPage() {
  const { hasPermission } = useAuth()
  const { toast } = useFeedback()
  const canCreate = hasPermission('purchases.create')

  const [purchases, setPurchases] = useState([])
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [header, setHeader] = useState(emptyHeader)
  const [lines, setLines] = useState([emptyLine()])
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const [detail, setDetail] = useState(null)

  const load = () =>
    Promise.all([getPurchases(), getProducts()])
      .then(([p, pr]) => {
        setPurchases(p)
        setProducts(pr)
      })
      .catch((err) => setPageError(errorMessage(err, 'No se pudieron cargar las compras.')))
      .finally(() => setLoading(false))

  useEffect(() => {
    load()
  }, [])

  const openForm = () => {
    setHeader(emptyHeader())
    setLines([emptyLine()])
    setErrors({})
    setFormOpen(true)
  }

  const updateLine = (index, patch) =>
    setLines(lines.map((l, i) => (i === index ? { ...l, ...patch } : l)))

  const removeLine = (index) => setLines(lines.filter((_, i) => i !== index))

  const total = lines.reduce((sum, l) => sum + Number(l.quantity || 0) * Number(l.price || 0), 0)

  const handleSubmit = async (e) => {
    e.preventDefault()
    const clientErrors = validate(header, lines)
    setErrors(clientErrors)
    if (Object.keys(clientErrors).length) return

    setSaving(true)
    try {
      const payload = {
        ...header,
        details: lines.map((l) => ({
          product_id: Number(l.product_id),
          quantity: Number(l.quantity),
          price: Number(l.price),
          observation: l.observation || null,
        })),
      }
      const { warnings } = await createPurchase(payload)
      setFormOpen(false)
      toast.success(
        ['Compra registrada. El stock se actualizó.', ...warnings].join(' ')
      )
      await load()
    } catch (err) {
      // Los errores de líneas (details.N.campo) no tienen campo en pantalla: el mensaje general los hace visibles.
      setErrors({ ...fieldErrors(err), form: errorMessage(err, 'No se pudo registrar la compra.') })
    } finally {
      setSaving(false)
    }
  }

  const exportExcel = () =>
    exportToExcel(
      purchases.map((p) => ({
        Fecha: p.date_bill,
        Factura: p.number_bill,
        Proveedor: p.provider,
        'Registrada por': p.user?.name ?? '',
        Líneas: p.details?.length ?? 0,
        Total: Number(p.total),
      })),
      'compras.xlsx',
      'Compras',
    )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Compras"
        description="Facturas de proveedores. Al registrar una compra, el stock de cada producto aumenta."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={exportExcel} disabled={purchases.length === 0}>
              <FileSpreadsheet className="size-4" aria-hidden="true" /> Exportar Excel (.xlsx)
            </Button>
            {canCreate && (
              <Button onClick={openForm}>
                <Plus className="size-4" aria-hidden="true" /> Nueva compra
              </Button>
            )}
          </div>
        }
      />

      <Card>
        <CardContent className="p-0">
          {pageError && <p role="alert" className="p-6 text-sm text-destructive">{pageError}</p>}
          {!pageError && (
            <Table label="Compras registradas">
              <thead className={THEAD_CLASS}>
                <tr>
                  <Th>Fecha</Th>
                  <Th>Factura</Th>
                  <Th>Proveedor</Th>
                  <Th>Registrada por</Th>
                  <Th align="right">Líneas</Th>
                  <Th align="right">Total</Th>
                  <Th align="right">Detalle</Th>
                </tr>
              </thead>
              <tbody>
                {loading && <TableRowsSkeleton rows={4} cols={7} />}
                {!loading && purchases.length === 0 && (
                  <tr>
                    <td colSpan={7}>
                      <EmptyState
                        icon={Truck}
                        title="Sin compras registradas"
                        description="Registra la factura de un proveedor para sumar stock."
                        action={canCreate && <Button onClick={openForm}><Plus className="size-4" aria-hidden="true" /> Nueva compra</Button>}
                      />
                    </td>
                  </tr>
                )}
                {!loading && purchases.map((p) => (
                  <TRow key={p.id}>
                    <Td>{p.date_bill}</Td>
                    <Td>{p.number_bill}</Td>
                    <Td className="font-medium">{p.provider}</Td>
                    <Td>{p.user?.name ?? '—'}</Td>
                    <Td align="right">{p.details?.length ?? 0}</Td>
                    <Td align="right" className="font-medium">{money(p.total)}</Td>
                    <Td align="right">
                      <IconTooltip label="Ver detalle">
                        <Button variant="outline" className="size-8 px-0" onClick={() => setDetail(p)} aria-label={`Ver detalle de la factura ${p.number_bill}`}>
                          <Eye className="size-4" aria-hidden="true" />
                        </Button>
                      </IconTooltip>
                    </Td>
                  </TRow>
                ))}
              </tbody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Maestro-detalle: cabecera + líneas de producto */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-4xl">
          <DialogTitle>Nueva compra</DialogTitle>
          <DialogDescription>Registra la factura del proveedor. Al guardar se suma el stock.</DialogDescription>

          <form onSubmit={handleSubmit} noValidate className="mt-4 flex flex-col gap-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Proveedor" name="provider" value={header.provider} error={errors.provider}
                onChange={(e) => setHeader({ ...header, provider: e.target.value })} />
              <Field label="Número de factura" name="number_bill" value={header.number_bill} error={errors.number_bill}
                onChange={(e) => setHeader({ ...header, number_bill: e.target.value })} />
              <Field label="Fecha" name="date_bill" type="date" value={header.date_bill} error={errors.date_bill}
                onChange={(e) => setHeader({ ...header, date_bill: e.target.value })} />
              <Field label="Observación" name="observation" value={header.observation}
                onChange={(e) => setHeader({ ...header, observation: e.target.value })} />
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Productos</span>
                <Button type="button" variant="outline" className="h-8" onClick={() => setLines([...lines, emptyLine()])}>
                  <Plus className="size-4" aria-hidden="true" /> Agregar línea
                </Button>
              </div>
              {/* Móvil: tarjeta por línea (producto arriba; cantidad, costo y subtotal abajo con etiqueta).
                  Escritorio (sm+): una fila de cuadrícula con cabecera; el producto ocupa el espacio sobrante. */}
              <div className="hidden text-xs font-medium uppercase tracking-wide text-muted-foreground sm:grid sm:grid-cols-[minmax(0,1fr)_96px_130px_120px_36px] sm:gap-2">
                <span>Producto</span>
                <span>Cantidad</span>
                <span>Costo unit.</span>
                <span className="text-right">Subtotal</span>
                <span><span className="sr-only">Quitar</span></span>
              </div>
              {lines.map((line, i) => (
                <div key={i} className="grid grid-cols-3 gap-x-3 gap-y-3 rounded-lg border border-border p-3 sm:grid-cols-[minmax(0,1fr)_96px_130px_120px_36px] sm:items-center sm:gap-2 sm:border-0 sm:p-0">
                  <div className="col-span-3 flex min-w-0 flex-col gap-1.5 sm:col-span-1">
                    <span className="text-xs font-medium text-muted-foreground sm:hidden">Producto</span>
                    <Select value={line.product_id} onValueChange={(v) => updateLine(i, { product_id: v })}>
                      <SelectTrigger className="w-full min-w-0 truncate" aria-label={`Producto de la línea ${i + 1}`}>
                        <SelectValue placeholder="Selecciona…" />
                      </SelectTrigger>
                      <SelectContent>
                        {products.filter((p) => p.status).map((p) => (
                          <SelectItem key={p.id} value={String(p.id)}>{p.code} · {p.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex min-w-[84px] flex-col gap-1.5 sm:min-w-0">
                    <span className="text-xs font-medium text-muted-foreground sm:hidden">Cantidad</span>
                    <Input type="number" min="1" step="1" aria-label={`Cantidad de la línea ${i + 1}`} value={line.quantity}
                      onChange={(e) => updateLine(i, { quantity: e.target.value })} />
                  </div>
                  <div className="flex min-w-[120px] flex-col gap-1.5 sm:min-w-0">
                    <span className="text-xs font-medium text-muted-foreground sm:hidden">Costo unit.</span>
                    <Input type="number" min="0" step="0.01" aria-label={`Costo unitario de la línea ${i + 1}`} value={line.price}
                      onChange={(e) => updateLine(i, { price: e.target.value })} />
                  </div>
                  <div className="flex min-w-0 flex-col gap-1.5 sm:items-end">
                    <span className="text-xs font-medium text-muted-foreground sm:hidden">Subtotal</span>
                    <span className="flex h-9 items-center text-sm tabular-nums">
                      {money(Number(line.quantity || 0) * Number(line.price || 0))}
                    </span>
                  </div>
                  <div className="col-span-3 flex justify-end sm:col-span-1 sm:justify-center">
                    <IconTooltip label="Quitar línea">
                      <Button type="button" variant="outline" className="size-8 px-0" onClick={() => removeLine(i)}
                        disabled={lines.length === 1} aria-label={`Quitar línea ${i + 1}`}>
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    </IconTooltip>
                  </div>
                </div>
              ))}
              {errors.lines && <p role="alert" className="text-xs text-destructive">{errors.lines}</p>}
            </div>

            <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-lg font-semibold tabular-nums">Total: {money(total)}</span>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancelar</Button>
                <Button type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Registrar compra'}</Button>
              </div>
            </div>
            {errors.form && <p role="alert" className="text-sm text-destructive">{errors.form}</p>}
          </form>
        </DialogContent>
      </Dialog>

      {/* Detalle de una compra ya registrada */}
      <Dialog open={!!detail} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="max-w-2xl">
          <DialogTitle>Factura {detail?.number_bill}</DialogTitle>
          <DialogDescription>
            {detail?.provider} · {detail?.date_bill} · Registrada por {detail?.user?.name ?? '—'}
          </DialogDescription>
          <div className="mt-4">
            <Table label={`Productos de la factura ${detail?.number_bill ?? ''}`}>
              <thead className={THEAD_CLASS}>
                <tr>
                  <Th>Producto</Th>
                  <Th align="right">Cant.</Th>
                  <Th align="right">Costo</Th>
                  <Th align="right">Subtotal</Th>
                </tr>
              </thead>
              <tbody>
                {detail?.details?.map((d) => (
                  <TRow key={d.id}>
                    <Td>{d.product?.name}</Td>
                    <Td align="right">{d.quantity}</Td>
                    <Td align="right">{money(d.price)}</Td>
                    <Td align="right">{money(d.total)}</Td>
                  </TRow>
                ))}
              </tbody>
            </Table>
          </div>
          <p className="mt-4 text-right text-lg font-semibold tabular-nums">Total: {money(detail?.total)}</p>
        </DialogContent>
      </Dialog>
    </div>
  )
}
