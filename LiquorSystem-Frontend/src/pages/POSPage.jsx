import { Minus, Plus, Printer, Search, SearchX, ShoppingCart, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { getProducts } from '@/api/products'
import { createSale } from '@/api/sales'
import { errorMessage } from '@/api/errors'
import { PrintableReceipt, ReceiptBody } from '@/components/receipt'
import { PageHeader } from '@/components/page-header'
import { StockBadge } from '@/components/stock-badge'
import { IconTooltip } from '@/components/icon-tooltip'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { useFeedback } from '@/context/feedbackStore'
import { money, stockOf, todayISO } from '@/lib/format'

// Venta de mostrador sin datos del cliente.
const DEFAULT_CLIENT = 'Consumidor Final'

export function POSPage() {
  const { toast } = useFeedback()
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const [search, setSearch] = useState('')

  const [cart, setCart] = useState([]) // { id, name, price, stock, quantity }
  const [client, setClient] = useState(DEFAULT_CLIENT)
  const [observation, setObservation] = useState('')
  const [cartError, setCartError] = useState('')
  const [saving, setSaving] = useState(false)
  const [receipt, setReceipt] = useState(null) // venta confirmada

  const load = () =>
    getProducts()
      .then(setProducts)
      .catch((err) => setPageError(errorMessage(err, 'No se pudo cargar el catálogo.')))
      .finally(() => setLoading(false))

  useEffect(() => {
    load()
  }, [])

  // Solo productos activos; el stock viene de la relación inventories.
  const catalog = useMemo(() => {
    const term = search.trim().toLowerCase()
    return products.filter(
      (p) => p.status && (!term || p.name.toLowerCase().includes(term) || p.code.toLowerCase().includes(term)),
    )
  }, [products, search])

  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0)

  const addToCart = (product) => {
    const stock = stockOf(product)
    const current = cart.find((i) => i.id === product.id)
    if (stock === 0) return setCartError(`${product.name} está agotado.`)
    if ((current?.quantity ?? 0) + 1 > stock) return setCartError(`Solo hay ${stock} unidades de ${product.name}.`)

    setCartError('')
    if (current) {
      setCart(cart.map((i) => (i.id === product.id ? { ...i, quantity: i.quantity + 1 } : i)))
    } else {
      setCart([...cart, { id: product.id, name: product.name, price: Number(product.price), stock, quantity: 1 }])
    }
  }

  const changeQuantity = (id, delta) => {
    const item = cart.find((i) => i.id === id)
    const next = item.quantity + delta
    if (next > item.stock) return setCartError(`Solo hay ${item.stock} unidades de ${item.name}.`)

    setCartError('')
    setCart(cart.map((i) => (i.id === id ? { ...i, quantity: Math.max(1, next) } : i)))
  }

  const removeFromCart = (id) => setCart(cart.filter((i) => i.id !== id))

  const handleCheckout = async () => {
    if (cart.length === 0) return setCartError('El carrito está vacío.')

    setSaving(true)
    setCartError('')
    try {
      const sale = await createSale({
        client: client.trim() || DEFAULT_CLIENT,
        date_bill: todayISO(),
        observation: observation || null,
        details: cart.map((i) => ({ product_id: i.id, quantity: i.quantity })),
      })
      setReceipt(sale)
      setCart([])
      setClient(DEFAULT_CLIENT)
      setObservation('')
      toast.success(`Venta #${sale.id} registrada por ${money(sale.total)}.`)
      await load() // refresca el stock mostrado
    } catch (err) {
      setCartError(errorMessage(err, 'No se pudo registrar la venta.'))
      await load()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      {/* Izquierda: catálogo */}
      <section className="flex min-w-0 flex-col gap-4">
        <PageHeader
          title="Punto de venta"
          description="Busca un producto, toca Agregar y cobra. El precio lo fija el sistema."
        />

        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            aria-label="Buscar producto por nombre o código"
            placeholder="Buscar por nombre o código…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 pl-9"
            autoFocus
          />
        </div>

        {pageError && <p role="alert" className="text-sm text-destructive">{pageError}</p>}

        {loading ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-44 rounded-xl" />
            ))}
          </div>
        ) : catalog.length === 0 ? (
          <Card>
            <EmptyState
              icon={SearchX}
              title={search ? 'Sin resultados' : 'No hay productos activos'}
              description={search ? `Ningún producto activo coincide con «${search.trim()}».` : 'Activa o crea productos para venderlos.'}
              action={search && <Button variant="outline" onClick={() => setSearch('')}>Limpiar búsqueda</Button>}
            />
          </Card>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {catalog.map((p) => {
              const stock = stockOf(p)
              return (
                <Card key={p.id} className="flex flex-col justify-between transition-shadow hover:shadow-md">
                  <CardContent className="flex flex-col gap-1.5 p-4">
                    <span className="text-xs text-muted-foreground">{p.code}</span>
                    <span className="font-medium leading-tight">{p.name}</span>
                    <span className="text-lg font-semibold tabular-nums">{money(p.price)}</span>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <StockBadge stock={stock} />
                      {stock > 0 && <span className="tabular-nums">{stock} disp.</span>}
                    </div>
                  </CardContent>
                  <div className="p-4 pt-0">
                    <Button className="w-full" disabled={stock === 0} onClick={() => addToCart(p)}>
                      <Plus className="size-4" aria-hidden="true" /> {stock === 0 ? 'Agotado' : 'Agregar'}
                    </Button>
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </section>

      {/* Derecha: carrito fijo visible al desplazarse, o comprobante */}
      <aside className="flex flex-col gap-4 lg:sticky lg:top-6 lg:self-start">
        {receipt ? (
          <Receipt sale={receipt} onNewSale={() => setReceipt(null)} />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <ShoppingCart className="size-5" aria-hidden="true" /> Carrito
                </span>
                {itemCount > 0 && <Badge variant="neutral">{itemCount} ítem(s)</Badge>}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="client">Cliente</Label>
                <Input id="client" value={client} onChange={(e) => setClient(e.target.value)} />
              </div>

              {cart.length === 0 ? (
                <EmptyState
                  icon={ShoppingCart}
                  title="Carrito vacío"
                  description="Agrega productos desde el catálogo."
                  className="py-8"
                />
              ) : (
                <ul className="flex flex-col divide-y divide-border">
                  {cart.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-2 py-3 text-sm">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{item.name}</p>
                        <p className="text-muted-foreground tabular-nums">{money(item.price)} c/u</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button variant="outline" className="size-8 px-0" onClick={() => changeQuantity(item.id, -1)} aria-label={`Disminuir ${item.name}`}>
                          <Minus className="size-3" aria-hidden="true" />
                        </Button>
                        <span className="w-8 text-center font-medium tabular-nums">{item.quantity}</span>
                        <Button variant="outline" className="size-8 px-0" onClick={() => changeQuantity(item.id, 1)} aria-label={`Aumentar ${item.name}`}>
                          <Plus className="size-3" aria-hidden="true" />
                        </Button>
                      </div>
                      <span className="w-24 text-right font-medium tabular-nums">{money(item.price * item.quantity)}</span>
                      <IconTooltip label="Quitar del carrito">
                        <Button variant="outline" className="size-8 px-0" onClick={() => removeFromCart(item.id)} aria-label={`Quitar ${item.name}`}>
                          <Trash2 className="size-3" aria-hidden="true" />
                        </Button>
                      </IconTooltip>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="observation">Observación</Label>
                <Input id="observation" value={observation} onChange={(e) => setObservation(e.target.value)} />
              </div>

              <div className="flex items-center justify-between border-t border-border pt-4">
                <span className="font-semibold">Total</span>
                <span className="text-2xl font-semibold tabular-nums">{money(total)}</span>
              </div>

              {cartError && <p role="alert" className="text-sm text-destructive">{cartError}</p>}

              <Button className="h-11 w-full" disabled={saving || cart.length === 0} onClick={handleCheckout}>
                {saving ? 'Procesando venta…' : 'Cobrar'}
              </Button>
            </CardContent>
          </Card>
        )}
      </aside>
    </div>
  )
}

// Comprobante en pantalla y copia para imprimir (ver components/receipt.jsx).
function Receipt({ sale, onNewSale }) {
  return (
    <>
      <Card>
        <CardContent className="flex flex-col gap-4 p-4">
          <ReceiptBody sale={sale} />
          <div className="flex gap-2 print:hidden">
            <Button variant="outline" className="flex-1" onClick={() => window.print()}>
              <Printer className="size-4" aria-hidden="true" /> Imprimir
            </Button>
            <Button className="flex-1" onClick={onNewSale}>Nueva venta</Button>
          </div>
        </CardContent>
      </Card>
      <PrintableReceipt sale={sale} />
    </>
  )
}
