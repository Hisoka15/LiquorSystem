import { useEffect, useMemo, useState } from 'react'
import { errorMessage } from '@/api/errors'
import { getRoleCatalog, updateRolePermissions } from '@/api/users'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { FilterChips } from '@/components/ui/chips'
import { TableRowsSkeleton } from '@/components/ui/skeleton'
import { useFeedback } from '@/context/feedbackStore'

// Nombres visibles de cada módulo (prefijo antes del punto en el nombre del permiso).
const MODULE_LABELS = {
  backups: 'Copias de seguridad',
  customers: 'Clientes',
  dashboard: 'Panel',
  inventory: 'Inventario',
  products: 'Productos',
  purchases: 'Compras',
  reports: 'Reportes',
  roles: 'Roles',
  sales: 'Ventas',
  suppliers: 'Proveedores',
  users: 'Usuarios',
}

// Orden de las tarjetas; un módulo que no esté aquí va al final.
const MODULE_ORDER = Object.keys(MODULE_LABELS)

// Sin este permiso el Administrador perdería el acceso a esta pantalla: no se le puede quitar desde la UI.
const LOCKED_PERMISSION = 'roles.manage'

// Gestión de permisos por rol (PUT /api/roles/{id} reemplaza la lista completa de permisos del rol).
export function RolePermissions() {
  const { toast } = useFeedback()
  const [roles, setRoles] = useState([])
  const [catalog, setCatalog] = useState([])
  const [roleId, setRoleId] = useState(null)
  const [selected, setSelected] = useState([]) // ids de permisos marcados
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    getRoleCatalog()
      .then(({ data, permissions }) => {
        setRoles(data)
        setCatalog(permissions)
        setRoleId(data[0]?.id ?? null)
        setSelected(data[0]?.permissions.map((p) => p.id) ?? [])
      })
      .catch((err) => setError(errorMessage(err, 'No se pudieron cargar los roles.')))
      .finally(() => setLoading(false))
  }, [])

  const role = roles.find((r) => r.id === roleId)
  const isLocked = (perm) => perm.name === LOCKED_PERMISSION && role?.name === 'Administrador'

  // Al cambiar de rol, las casillas muestran sus permisos actuales.
  const chooseRole = (id) => {
    setRoleId(id)
    setSelected(roles.find((r) => r.id === id)?.permissions.map((p) => p.id) ?? [])
  }

  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  // Marca todos los permisos editables del módulo, o los desmarca si ya estaban todos marcados.
  const toggleModule = (perms) => {
    const editable = perms.filter((p) => !isLocked(p)).map((p) => p.id)
    const allOn = editable.every((id) => selected.includes(id))
    setSelected((s) => (allOn ? s.filter((id) => !editable.includes(id)) : [...new Set([...s, ...editable])]))
  }

  // Agrupa el catálogo por módulo y ordena las tarjetas según MODULE_ORDER.
  const groups = useMemo(() => {
    const byModule = {}
    catalog.forEach((p) => {
      const mod = p.name.split('.')[0]
      byModule[mod] ??= []
      byModule[mod].push(p)
    })
    const rank = (mod) => (MODULE_ORDER.includes(mod) ? MODULE_ORDER.indexOf(mod) : MODULE_ORDER.length)
    return Object.entries(byModule).sort(([a], [b]) => rank(a) - rank(b))
  }, [catalog])

  const save = async () => {
    setSaving(true)
    try {
      const updated = await updateRolePermissions(roleId, selected)
      setRoles(roles.map((r) => (r.id === roleId ? updated : r)))
      toast.success(`Permisos de ${updated.name} guardados.`)
    } catch (err) {
      toast.error(errorMessage(err, 'No se pudieron guardar los permisos.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      {/* Cabecera pegada al desplazar: el selector de rol y "Guardar" siempre a la vista. */}
      <div className="sticky top-14 z-10 flex flex-wrap items-start justify-between gap-3 rounded-t-xl border-b border-border bg-card p-4 md:top-0 md:p-6">
        <div className="flex min-w-0 flex-col gap-3">
          <div>
            <CardTitle>Permisos por rol</CardTitle>
            <CardDescription>
              Marca lo que puede hacer cada rol. Los cambios se aplican de inmediato en el servidor; los menús se actualizan al recargar.
            </CardDescription>
          </div>
          {!loading && !error && (
            <FilterChips
              label="Rol"
              options={roles.map((r) => ({ value: String(r.id), label: r.name }))}
              value={String(roleId)}
              onChange={(v) => chooseRole(Number(v))}
            />
          )}
        </div>
        {!loading && !error && (
          <Button onClick={save} disabled={saving || !role}>{saving ? 'Guardando…' : 'Guardar permisos'}</Button>
        )}
      </div>

      <div className="p-4 md:p-6">
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {loading && <TableRowsSkeleton rows={3} cols={2} />}
        {!loading && !error && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {groups.map(([mod, perms]) => {
              const editable = perms.filter((p) => !isLocked(p))
              const allOn = editable.length > 0 && editable.every((p) => selected.includes(p.id))
              return (
                <section key={mod} aria-labelledby={`perm-${mod}`} className="flex flex-col gap-2 rounded-lg border border-border bg-background p-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 id={`perm-${mod}`} className="text-sm font-semibold">{MODULE_LABELS[mod] ?? mod}</h3>
                    <Button
                      type="button"
                      variant="outline"
                      className="h-7 px-2 text-xs"
                      onClick={() => toggleModule(perms)}
                      disabled={editable.length === 0}
                    >
                      {allOn ? 'Desmarcar' : 'Marcar todos'}
                    </Button>
                  </div>
                  <ul className="flex flex-col gap-1.5">
                    {perms.map((p) => (
                      <li key={p.id}>
                        <label className="flex cursor-pointer items-center gap-2 text-sm" title={p.name}>
                          <input
                            type="checkbox"
                            className="size-4 accent-blue-600"
                            checked={selected.includes(p.id)}
                            onChange={() => toggle(p.id)}
                            disabled={isLocked(p)}
                          />
                          {p.description}
                        </label>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </div>
        )}
      </div>
    </Card>
  )
}
