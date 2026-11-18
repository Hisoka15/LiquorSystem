import { FileSpreadsheet, Package, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { errorMessage } from '@/api/errors'
import { createProduct, deleteProduct, getProducts, updateProduct } from '@/api/products'
import { PageHeader } from '@/components/page-header'
import { StockBadge } from '@/components/stock-badge'
import { IconTooltip } from '@/components/icon-tooltip'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { Field } from '@/components/ui/field'
import { FilterChips } from '@/components/ui/chips'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TRow, Td, Th, THEAD_CLASS } from '@/components/ui/data-table'
import { TableRowsSkeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/context/authStore'
import { useFeedback } from '@/context/feedbackStore'
import { exportToExcel } from '@/lib/excel'
import { LOW_STOCK, money, stockOf } from '@/lib/format'

const EMPTY_FORM = {
  code: '',
  name: '',
  description: '',
  unit_of_measurement: '',
  type_of_measurement: '',
  price: '',
  status: true,
}

const STOCK_FILTERS = [
  { value: 'all', label: 'Todos' },
  { value: 'low', label: 'Stock bajo' },
  { value: 'out', label: 'Agotados' },
]

// Mismas reglas que ProductController::validated().
function validate(form) {
  const errors = {}
  if (!form.code.trim()) errors.code = 'El código es obligatorio.'
  if (!form.name.trim()) errors.name = 'El nombre es obligatorio.'
  if (!form.unit_of_measurement.trim()) errors.unit_of_measurement = 'La unidad es obligatoria.'
  if (!form.type_of_measurement.trim()) errors.type_of_measurement = 'El tipo de medida es obligatorio.'
  if (form.price === '' || Number.isNaN(Number(form.price))) errors.price = 'Ingresa un precio válido.'
  else if (Number(form.price) < 0) errors.price = 'El precio no puede ser negativo.'
  return errors
}

export function ProductsPage() {
  const { hasPermission } = useAuth()
  const { toast, confirm } = useFeedback()
  const canCreate = hasPermission('products.create')
  const canUpdate = hasPermission('products.update')
  const canDelete = hasPermission('products.deactivate')
  // Solo muestra la columna de acciones si el usuario puede editar o eliminar (Vendedor y Consulta no).
  const canManage = canUpdate || canDelete
  const columns = canManage ? 9 : 8

  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const [search, setSearch] = useState('')
  const [onlyActive, setOnlyActive] = useState(true)
  const [stockFilter, setStockFilter] = useState('all')

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState(null) // null = nuevo producto
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const load = () =>
    getProducts()
      .then(setProducts)
      .catch((err) => setPageError(errorMessage(err, 'No se pudieron cargar los productos.')))
      .finally(() => setLoading(false))

  useEffect(() => {
    load()
  }, [])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return products.filter((p) => {
      if (onlyActive && !p.status) return false
      const stock = stockOf(p)
      if (stockFilter === 'low' && !(stock > 0 && stock <= LOW_STOCK)) return false
      if (stockFilter === 'out' && stock !== 0) return false
      if (!term) return true
      return p.name.toLowerCase().includes(term) || p.code.toLowerCase().includes(term)
    })
  }, [products, search, onlyActive, stockFilter])

  const hasFilters = search || !onlyActive || stockFilter !== 'all'
  const clearFilters = () => {
    setSearch('')
    setOnlyActive(true)
    setStockFilter('all')
  }

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setErrors({})
    setDialogOpen(true)
  }

  const openEdit = (product) => {
    setEditing(product)
    setForm(Object.fromEntries(Object.keys(EMPTY_FORM).map((k) => [k, product[k] ?? ''])))
    setErrors({})
    setDialogOpen(true)
  }

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    const clientErrors = validate(form)
    setErrors(clientErrors)
    if (Object.keys(clientErrors).length) return

    const payload = { ...form, price: Number(form.price) }
    setSaving(true)
    try {
      if (editing) await updateProduct(editing.id, payload)
      else await createProduct(payload)
      setDialogOpen(false)
      toast.success(editing ? 'Producto actualizado.' : 'Producto creado.')
      await load()
    } catch (err) {
      // Errores de validación del servidor (422): { errors: { campo: [mensaje] } }
      const serverErrors = err.response?.data?.errors ?? {}
      setErrors(
        Object.fromEntries(
          Object.entries(serverErrors).map(([field, msgs]) => [field, msgs[0]]),
        ),
      )
      if (!Object.keys(serverErrors).length) {
        setErrors({ form: err.response?.data?.message ?? 'No se pudo guardar el producto.' })
      }
    } finally {
      setSaving(false)
    }
  }

  const handleDeactivate = async (product) => {
    const ok = await confirm({
      title: 'Dar de baja producto',
      description: `Se dará de baja "${product.name}". Dejará de aparecer para vender, pero su historial se conserva en el kárdex.`,
      confirmText: 'Sí, dar de baja',
      destructive: true,
      requireText: 'DAR DE BAJA',
    })
    if (!ok) return
    try {
      await deleteProduct(product.id)
      toast.success('Producto dado de baja.')
      await load()
    } catch (err) {
      toast.error(errorMessage(err, 'No se pudo dar de baja el producto.'))
    }
  }

  // Exporta lo que se ve en pantalla (después de búsqueda y filtros).
  const exportExcel = () =>
    exportToExcel(
      filtered.map((p) => ({
        Código: p.code,
        Nombre: p.name,
        'Tipo de medida': p.type_of_measurement,
        Unidad: p.unit_of_measurement,
        Precio: Number(p.price),
        Stock: stockOf(p),
        Estado: p.status ? 'Activo' : 'Inactivo',
      })),
      'productos.xlsx',
      'Productos',
    )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Productos e inventario"
        description="Catálogo, precios y niveles de stock. El stock sube con las compras y baja con las ventas."
        actions={
          canCreate && (
            <Button onClick={openCreate}>
              <Plus className="size-4" aria-hidden="true" /> Nuevo producto
            </Button>
          )
        }
      />

      <Card>
        <CardHeader className="gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                type="search"
                aria-label="Buscar por nombre o código"
                placeholder="Buscar por nombre o código…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={onlyActive}
                onChange={(e) => setOnlyActive(e.target.checked)}
                className="size-4 accent-blue-600"
              />
              Solo activos
            </label>
            {hasFilters && (
              <Button variant="outline" className="h-8" onClick={clearFilters}>Limpiar filtros</Button>
            )}
            <Button variant="outline" className="ml-auto h-8" onClick={exportExcel} disabled={filtered.length === 0}>
              <FileSpreadsheet className="size-4" aria-hidden="true" /> Exportar Excel (.xlsx)
            </Button>
          </div>
          <FilterChips label="Filtrar por stock" options={STOCK_FILTERS} value={stockFilter} onChange={setStockFilter} />
        </CardHeader>

        <CardContent className="p-0">
          {pageError && <p role="alert" className="p-6 text-sm text-destructive">{pageError}</p>}
          {!pageError && (
            <Table label="Listado de productos">
              <thead className={THEAD_CLASS}>
                <tr>
                  <Th>Código</Th>
                  <Th>Nombre</Th>
                  <Th>Tipo de medida</Th>
                  <Th>Unidad</Th>
                  <Th align="right">Precio</Th>
                  <Th align="right">Stock</Th>
                  <Th>Nivel</Th>
                  <Th>Estado</Th>
                  {canManage && <Th align="right">Acciones</Th>}
                </tr>
              </thead>
              <tbody>
                {loading && <TableRowsSkeleton rows={5} cols={columns} />}
                {!loading && filtered.length === 0 && (
                  <tr>
                    <td colSpan={columns}>
                      {products.length === 0 ? (
                        <EmptyState
                          icon={Package}
                          title="Aún no hay productos"
                          description="Crea el primero para empezar a vender y registrar compras."
                          action={canCreate && <Button onClick={openCreate}><Plus className="size-4" aria-hidden="true" /> Nuevo producto</Button>}
                        />
                      ) : (
                        <EmptyState
                          icon={Search}
                          title="Ningún producto coincide"
                          description="Prueba con otra búsqueda o quita los filtros."
                          action={<Button variant="outline" onClick={clearFilters}>Limpiar filtros</Button>}
                        />
                      )}
                    </td>
                  </tr>
                )}
                {!loading && filtered.map((p) => {
                  const stock = stockOf(p)
                  return (
                    <TRow key={p.id}>
                      <Td className="text-muted-foreground">{p.code}</Td>
                      <Td className="font-medium">{p.name}</Td>
                      <Td>{p.type_of_measurement}</Td>
                      <Td>{p.unit_of_measurement}</Td>
                      <Td align="right">{money(p.price)}</Td>
                      <Td align="right" className="font-medium">{stock}</Td>
                      <Td><StockBadge stock={stock} /></Td>
                      <Td>
                        <Badge variant={p.status ? 'success' : 'neutral'}>{p.status ? 'Activo' : 'Inactivo'}</Badge>
                      </Td>
                      {canManage && (
                        <Td>
                          <div className="flex justify-end gap-2">
                            {canUpdate && (
                              <IconTooltip label="Editar">
                                <Button variant="outline" className="size-8 px-0" onClick={() => openEdit(p)} aria-label={`Editar ${p.name}`}>
                                  <Pencil className="size-4" aria-hidden="true" />
                                </Button>
                              </IconTooltip>
                            )}
                            {canDelete && p.status && (
                              <IconTooltip label={stock > 0 ? `No se puede dar de baja: tiene ${stock} unidades en stock` : 'Dar de baja'}>
                                {/* span: un botón deshabilitado no recibe el hover que abre el tooltip */}
                                <span className="inline-flex">
                                  <Button variant="destructive" className="size-8 px-0" disabled={stock > 0} onClick={() => handleDeactivate(p)} aria-label={`Dar de baja ${p.name}`}>
                                    <Trash2 className="size-4" aria-hidden="true" />
                                  </Button>
                                </span>
                              </IconTooltip>
                            )}
                          </div>
                        </Td>
                      )}
                    </TRow>
                  )
                })}
              </tbody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogTitle>{editing ? 'Editar producto' : 'Nuevo producto'}</DialogTitle>
          <DialogDescription>Los campos marcados son obligatorios.</DialogDescription>
          <form onSubmit={handleSubmit} noValidate className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Código" name="code" value={form.code} error={errors.code} onChange={handleChange} />
            <Field label="Precio (C$)" name="price" type="number" step="0.01" min="0" value={form.price} error={errors.price} onChange={handleChange} />
            <Field label="Nombre" name="name" value={form.name} error={errors.name} onChange={handleChange} className="sm:col-span-2" />
            <Field label="Tipo de medida" name="type_of_measurement" value={form.type_of_measurement} error={errors.type_of_measurement} onChange={handleChange} />
            <Field label="Unidad" name="unit_of_measurement" value={form.unit_of_measurement} error={errors.unit_of_measurement} onChange={handleChange} />
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="description">Descripción</Label>
              <textarea
                id="description"
                name="description"
                rows={2}
                value={form.description ?? ''}
                onChange={handleChange}
                className="rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            {editing && !editing.status && (
              <label className="flex cursor-pointer items-center gap-2 text-sm sm:col-span-2">
                <input
                  type="checkbox"
                  name="status"
                  checked={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.checked })}
                  className="size-4 accent-blue-600"
                />
                Producto activo
              </label>
            )}
            {errors.form && <p role="alert" className="text-sm text-destructive sm:col-span-2">{errors.form}</p>}
            <div className="flex flex-col-reverse gap-2 sm:col-span-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
