import { DatabaseBackup, Download, RotateCcw, Search, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createBackup, deleteBackup, downloadBackupFile, getBackups, restoreBackup } from '@/api/backups'
import { errorMessage } from '@/api/errors'
import { PageHeader } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { TableRowsSkeleton } from '@/components/ui/skeleton'
import { Table, TRow, Td, Th, THEAD_CLASS } from '@/components/ui/data-table'
import { useAuth } from '@/context/authStore'
import { useFeedback } from '@/context/feedbackStore'
import { downloadBlob } from '@/lib/download'
import { formatBytes } from '@/lib/format'

const CONFIRM_WORD = 'RESTAURAR'

export function BackupsPage() {
  const { toast, confirm } = useFeedback()
  const { clearSession } = useAuth()
  const navigate = useNavigate()
  const [backups, setBackups] = useState([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const [working, setWorking] = useState(false)
  const [search, setSearch] = useState('')

  const [restoreTarget, setRestoreTarget] = useState(null) // nombre del archivo a restaurar
  const [confirmText, setConfirmText] = useState('')
  const [restoreError, setRestoreError] = useState('')

  const load = () =>
    getBackups()
      .then(setBackups)
      .catch((err) => setPageError(errorMessage(err, 'No se pudieron cargar las copias.')))
      .finally(() => setLoading(false))

  useEffect(() => {
    load()
  }, [])

  // El servidor devuelve las copias del más reciente al más antiguo; el primero es el "más reciente".
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return term ? backups.filter((b) => b.name.toLowerCase().includes(term)) : backups
  }, [backups, search])

  const handleCreate = async () => {
    setWorking(true)
    setPageError('')
    try {
      const { name } = await createBackup()
      toast.success(`Copia generada: ${name}`)
      await load()
    } catch (err) {
      setPageError(errorMessage(err, 'No se pudo generar la copia.'))
    } finally {
      setWorking(false)
    }
  }

  const handleDownload = async (name) => {
    try {
      downloadBlob(name, await downloadBackupFile(name))
    } catch (err) {
      setPageError(errorMessage(err, 'No se pudo descargar la copia.'))
    }
  }

  const handleDelete = async (name) => {
    const ok = await confirm({
      title: 'Eliminar copia de seguridad',
      description: `Se eliminará el archivo ${name}. Esta acción no se puede deshacer.`,
      confirmText: 'Sí, eliminar',
      destructive: true,
      requireText: 'ELIMINAR',
    })
    if (!ok) return
    try {
      await deleteBackup(name)
      toast.success(`Copia eliminada: ${name}`)
      await load()
    } catch (err) {
      toast.error(errorMessage(err, 'No se pudo eliminar la copia.'))
    }
  }

  const openRestore = (name) => {
    setRestoreTarget(name)
    setConfirmText('')
    setRestoreError('')
  }

  const handleRestore = async () => {
    setWorking(true)
    setRestoreError('')
    try {
      await restoreBackup(restoreTarget)
      setRestoreTarget(null)
      // La restauración reemplaza tokens de Sanctum: la sesión actual ya no existe. No se llama a load() (daría 401).
      toast.success('Base de datos restaurada correctamente. Por seguridad, inicia sesión nuevamente.')
      clearSession()
      navigate('/login', { replace: true })
    } catch (err) {
      setRestoreError(errorMessage(err, 'No se pudo restaurar la base de datos.'))
      await load() // la copia de seguridad previa puede haberse creado aunque la restauración falle
    } finally {
      setWorking(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Copias de seguridad"
        description="Respaldos de la base de datos. Antes de restaurar, el sistema guarda una copia del estado actual."
        actions={
          <Button onClick={handleCreate} disabled={working}>
            <DatabaseBackup className="size-4" aria-hidden="true" /> {working ? 'Procesando…' : 'Generar nuevo respaldo'}
          </Button>
        }
      />
      {pageError && <p role="alert" className="text-sm text-destructive">{pageError}</p>}

      <Card>
        <CardHeader className="gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Copias disponibles</CardTitle>
              <CardDescription>Archivos .sql, del más reciente al más antiguo.</CardDescription>
            </div>
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                type="search"
                aria-label="Buscar copia por nombre de archivo"
                placeholder="Buscar por nombre…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <Table label="Copias de seguridad disponibles">
            <thead className={THEAD_CLASS}>
              <tr>
                <Th>Archivo</Th>
                <Th>Fecha</Th>
                <Th align="right">Tamaño</Th>
                <Th align="right">Acciones</Th>
              </tr>
            </thead>
            <tbody>
              {loading && <TableRowsSkeleton rows={3} cols={4} />}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={4}>
                    {backups.length === 0 ? (
                      <EmptyState
                        icon={DatabaseBackup}
                        title="Aún no hay copias"
                        description="Genera un respaldo antes de hacer cambios importantes."
                        action={<Button onClick={handleCreate} disabled={working}><DatabaseBackup className="size-4" aria-hidden="true" /> Generar nuevo respaldo</Button>}
                      />
                    ) : (
                      <EmptyState
                        icon={Search}
                        title="Ninguna copia coincide"
                        description="Prueba con otro nombre de archivo."
                        action={<Button variant="outline" onClick={() => setSearch('')}>Limpiar búsqueda</Button>}
                      />
                    )}
                  </td>
                </tr>
              )}
              {!loading && filtered.map((b) => (
                <TRow key={b.name}>
                  <Td className="font-mono text-xs">
                    <span className="flex flex-wrap items-center gap-2">
                      {b.name}
                      {b.name === backups[0]?.name && <Badge variant="success">Más reciente</Badge>}
                    </span>
                  </Td>
                  <Td className="whitespace-nowrap">{new Date(b.created_at).toLocaleString('es-NI')}</Td>
                  <Td align="right">{formatBytes(b.size)}</Td>
                  <Td>
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button variant="outline" className="h-8 gap-1 px-2" onClick={() => handleDownload(b.name)}>
                        <Download className="size-4" aria-hidden="true" /> Descargar
                      </Button>
                      <Button variant="destructive" className="h-8 gap-1 px-2" onClick={() => openRestore(b.name)}>
                        <RotateCcw className="size-4" aria-hidden="true" /> Restaurar
                      </Button>
                      <Button variant="outline" className="h-8 gap-1 px-2" onClick={() => handleDelete(b.name)}>
                        <Trash2 className="size-4" aria-hidden="true" /> Eliminar
                      </Button>
                    </div>
                  </Td>
                </TRow>
              ))}
            </tbody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!restoreTarget} onOpenChange={(open) => !open && !working && setRestoreTarget(null)}>
        <DialogContent>
          <DialogTitle>Restaurar base de datos</DialogTitle>
          <DialogDescription>
            Todos los datos actuales se reemplazarán por los de la copia <strong>{restoreTarget}</strong>. Antes se
            creará una copia de seguridad del estado actual.
            <span className="mt-3 block font-medium text-destructive">
              Nota: Al restaurar la base de datos, tu sesión actual se cerrará automáticamente y deberás volver a iniciar sesión.
            </span>
          </DialogDescription>
          <div className="mt-4 flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="restore-confirm">Escribe {CONFIRM_WORD} para confirmar</Label>
              <Input
                id="restore-confirm"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder={CONFIRM_WORD}
                autoComplete="off"
              />
            </div>
            {restoreError && <p role="alert" className="text-sm text-destructive">{restoreError}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRestoreTarget(null)} disabled={working}>Cancelar</Button>
              <Button
                variant="destructive"
                onClick={handleRestore}
                disabled={working || confirmText !== CONFIRM_WORD}
              >
                {working ? 'Restaurando…' : 'Restaurar'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
