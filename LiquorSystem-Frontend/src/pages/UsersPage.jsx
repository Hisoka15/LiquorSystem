import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Pencil, Plus, Power, Search, Trash2, Users as UsersIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { errorMessage, fieldErrors } from '@/api/errors'
import { createUser, deleteUser, getRoles, getUsers, updateUser } from '@/api/users'
import { PageHeader } from '@/components/page-header'
import { RolePermissions } from '@/components/role-permissions'
import { IconTooltip } from '@/components/icon-tooltip'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { FilterChips } from '@/components/ui/chips'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { TableRowsSkeleton } from '@/components/ui/skeleton'
import { Table, TRow, Td, Th, THEAD_CLASS } from '@/components/ui/data-table'
import { useAuth } from '@/context/authStore'
import { cn } from '@/lib/utils'
import { useFeedback } from '@/context/feedbackStore'

const EMPTY_FORM = { name: '', email: '', password: '', role_id: '', status: 'active' }

const STATUS_FILTERS = [
  { value: 'all', label: 'Todos' },
  { value: 'active', label: 'Activos' },
  { value: 'inactive', label: 'Inactivos' },
]

// Mismas reglas que UserController; el rol es obligatorio en la UI porque el login rechaza usuarios sin rol.
function validate(form, editing) {
  const errors = {}
  if (!form.name.trim()) errors.name = 'El nombre es obligatorio.'
  if (!form.email.trim()) errors.email = 'El correo es obligatorio.'
  else if (!/^\S+@\S+\.\S+$/.test(form.email)) errors.email = 'Correo no válido.'
  if (!editing && !form.password) errors.password = 'La contraseña es obligatoria.'
  if (form.password && form.password.length < 8) errors.password = 'Mínimo 8 caracteres.'
  if (!form.role_id) errors.role_id = 'Selecciona un rol.'
  return errors
}

export function UsersPage() {
  const { user: me, hasPermission } = useAuth()
  const { toast, confirm } = useFeedback()
  const canCreate = hasPermission('users.create')
  const canUpdate = hasPermission('users.update')
  const canDelete = hasPermission('users.delete')

  const [users, setUsers] = useState([])
  const [roles, setRoles] = useState([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [tab, setTab] = useState('usuarios') // 'usuarios' | 'roles'
  const canManageRoles = hasPermission('roles.manage')

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState(null) // null = nueva cuenta
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const load = () =>
    Promise.all([getUsers(), getRoles()])
      .then(([u, r]) => {
        setUsers(u)
        setRoles(r)
      })
      .catch((err) => setPageError(errorMessage(err, 'No se pudieron cargar los usuarios.')))
      .finally(() => setLoading(false))

  useEffect(() => {
    load()
  }, [])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return users.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false
      if (!term) return true
      return u.name.toLowerCase().includes(term) || u.email.toLowerCase().includes(term)
    })
  }, [users, search, statusFilter])

  const hasFilters = search || statusFilter !== 'all'
  const clearFilters = () => {
    setSearch('')
    setStatusFilter('all')
  }

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setErrors({})
    setDialogOpen(true)
  }

  const openEdit = (u) => {
    setEditing(u)
    setForm({ name: u.name, email: u.email, password: '', role_id: String(u.role_id ?? ''), status: u.status })
    setErrors({})
    setDialogOpen(true)
  }

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    const clientErrors = validate(form, editing)
    setErrors(clientErrors)
    if (Object.keys(clientErrors).length) return

    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      role_id: Number(form.role_id),
      status: form.status,
      ...(form.password ? { password: form.password } : {}),
    }

    setSaving(true)
    try {
      if (editing) await updateUser(editing.id, payload)
      else await createUser(payload)
      setDialogOpen(false)
      toast.success(editing ? 'Usuario actualizado.' : 'Usuario creado.')
      await load()
    } catch (err) {
      const serverErrors = fieldErrors(err)
      setErrors(Object.keys(serverErrors).length ? serverErrors : { form: errorMessage(err, 'No se pudo guardar.') })
    } finally {
      setSaving(false)
    }
  }

  // Activar/desactivar reenvía la cuenta completa (el PUT exige name y email).
  const toggleStatus = async (u) => {
    const activate = u.status !== 'active'
    const ok = await confirm({
      title: activate ? 'Activar cuenta' : 'Desactivar cuenta',
      description: activate
        ? `${u.name} podrá volver a iniciar sesión.`
        : `${u.name} no podrá iniciar sesión y sus sesiones activas se cerrarán.`,
      confirmText: activate ? 'Sí, activar' : 'Sí, desactivar',
      destructive: !activate,
    })
    if (!ok) return
    try {
      await updateUser(u.id, { name: u.name, email: u.email, role_id: u.role_id, status: activate ? 'active' : 'inactive' })
      toast.success(`Cuenta de ${u.name} ${activate ? 'activada' : 'desactivada'}.`)
      await load()
    } catch (err) {
      toast.error(errorMessage(err, 'No se pudo cambiar el estado.'))
    }
  }

  const handleDelete = async (u) => {
    const ok = await confirm({
      title: 'Eliminar usuario',
      description: `Se eliminará la cuenta de ${u.name}. Esta acción no se puede deshacer.`,
      confirmText: 'Sí, eliminar',
      destructive: true,
      requireText: 'ELIMINAR',
    })
    if (!ok) return
    try {
      await deleteUser(u.id)
      toast.success('Usuario eliminado.')
      await load()
    } catch (err) {
      toast.error(errorMessage(err, 'No se pudo eliminar el usuario.'))
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Usuarios y roles"
        description="Cuentas que pueden iniciar sesión. El rol define qué módulos ve cada persona."
        actions={
          canCreate && (
            <Button onClick={openCreate}>
              <Plus className="size-4" aria-hidden="true" /> Nuevo usuario
            </Button>
          )
        }
      />

      {canManageRoles && (
        <div role="tablist" aria-label="Secciones" className="flex gap-1 border-b border-border">
          {[['usuarios', 'Usuarios'], ['roles', 'Permisos por rol']].map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={cn(
                '-mb-px cursor-pointer border-b-2 px-4 py-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                tab === id ? 'border-blue-600 text-blue-700' : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {tab === 'usuarios' && (
      <Card>
        <CardHeader className="gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                type="search"
                aria-label="Buscar por nombre o correo"
                placeholder="Buscar por nombre o correo…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            {hasFilters && <Button variant="outline" className="h-8" onClick={clearFilters}>Limpiar filtros</Button>}
          </div>
          <FilterChips label="Filtrar por estado" options={STATUS_FILTERS} value={statusFilter} onChange={setStatusFilter} />
        </CardHeader>

        <CardContent className="p-0">
          {pageError && <p role="alert" className="p-6 text-sm text-destructive">{pageError}</p>}
          {!pageError && (
            <Table label="Listado de usuarios">
              <thead className={THEAD_CLASS}>
                <tr>
                  <Th>Nombre</Th>
                  <Th>Correo</Th>
                  <Th>Rol</Th>
                  <Th>Estado</Th>
                  <Th>Último acceso</Th>
                  <Th align="right">Acciones</Th>
                </tr>
              </thead>
              <tbody>
                {loading && <TableRowsSkeleton rows={4} cols={6} />}
                {!loading && filtered.length === 0 && (
                  <tr>
                    <td colSpan={6}>
                      {users.length === 0 ? (
                        <EmptyState
                          icon={UsersIcon}
                          title="Sin usuarios"
                          description="Crea la primera cuenta para que alguien pueda iniciar sesión."
                          action={canCreate && <Button onClick={openCreate}><Plus className="size-4" aria-hidden="true" /> Nuevo usuario</Button>}
                        />
                      ) : (
                        <EmptyState
                          icon={Search}
                          title="Ningún usuario coincide"
                          description="Prueba con otra búsqueda o quita el filtro de estado."
                          action={<Button variant="outline" onClick={clearFilters}>Limpiar filtros</Button>}
                        />
                      )}
                    </td>
                  </tr>
                )}
                {!loading && filtered.map((u) => {
                  const isMe = u.id === me?.id
                  const active = u.status === 'active'
                  return (
                    <TRow key={u.id}>
                      <Td className="font-medium">
                        {u.name} {isMe && <span className="text-xs font-normal text-muted-foreground">(tú)</span>}
                      </Td>
                      <Td>{u.email}</Td>
                      <Td>{u.role?.name ?? <span className="text-muted-foreground">Sin rol</span>}</Td>
                      <Td>
                        <Badge variant={active ? 'success' : 'neutral'}>{active ? 'Activo' : 'Inactivo'}</Badge>
                      </Td>
                      <Td className="whitespace-nowrap">
                        {u.last_login ? new Date(u.last_login).toLocaleString('es-NI') : <span className="text-muted-foreground">Nunca</span>}
                      </Td>
                      <Td>
                        <div className="flex justify-end gap-2">
                          {canUpdate && (
                            <IconTooltip label={isMe ? 'No puedes desactivar tu propia cuenta' : active ? 'Desactivar cuenta' : 'Activar cuenta'}>
                              <Button variant="outline" className="size-8 px-0" onClick={() => toggleStatus(u)}
                                disabled={isMe} aria-label={`${active ? 'Desactivar' : 'Activar'} a ${u.name}`}>
                                <Power className="size-4" aria-hidden="true" />
                              </Button>
                            </IconTooltip>
                          )}
                          {canUpdate && (
                            <IconTooltip label="Editar">
                              <Button variant="outline" className="size-8 px-0" onClick={() => openEdit(u)} aria-label={`Editar a ${u.name}`}>
                                <Pencil className="size-4" aria-hidden="true" />
                              </Button>
                            </IconTooltip>
                          )}
                          {canDelete && (
                            <IconTooltip label={isMe ? 'No puedes eliminar tu propia cuenta' : 'Eliminar cuenta'}>
                              <Button variant="destructive" className="size-8 px-0" onClick={() => handleDelete(u)}
                                disabled={isMe} aria-label={`Eliminar a ${u.name}`}>
                                <Trash2 className="size-4" aria-hidden="true" />
                              </Button>
                            </IconTooltip>
                          )}
                        </div>
                      </Td>
                    </TRow>
                  )
                })}
              </tbody>
            </Table>
          )}
        </CardContent>
      </Card>
      )}

      {tab === 'roles' && canManageRoles && <RolePermissions />}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogTitle>{editing ? 'Editar usuario' : 'Nuevo usuario'}</DialogTitle>
          <DialogDescription>
            {editing ? 'Deja la contraseña vacía para no cambiarla.' : 'La cuenta podrá iniciar sesión con este correo.'}
          </DialogDescription>

          <form onSubmit={handleSubmit} noValidate className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Nombre" name="name" value={form.name} error={errors.name} onChange={handleChange} className="sm:col-span-2" />
            <Field label="Correo" name="email" type="email" value={form.email} error={errors.email} onChange={handleChange} className="sm:col-span-2" />
            <Field label={editing ? 'Nueva contraseña' : 'Contraseña'} name="password" type="password" value={form.password} error={errors.password} onChange={handleChange} />

            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Rol</span>
              <Select value={form.role_id} onValueChange={(v) => setForm({ ...form, role_id: v })}>
                <SelectTrigger className="w-full" aria-label="Rol" aria-invalid={errors.role_id ? true : undefined}>
                  <SelectValue placeholder="Selecciona…" />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((r) => <SelectItem key={r.id} value={String(r.id)}>{r.name}</SelectItem>)}
                </SelectContent>
              </Select>
              {errors.role_id && <p id="role_id-error" className="text-xs text-destructive">{errors.role_id}</p>}
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Estado</span>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })} disabled={editing?.id === me?.id}>
                <SelectTrigger className="w-full" aria-label="Estado">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Activo</SelectItem>
                  <SelectItem value="inactive">Inactivo</SelectItem>
                </SelectContent>
              </Select>
            </div>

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
