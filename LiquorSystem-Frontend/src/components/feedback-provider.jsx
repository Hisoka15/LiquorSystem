import { useCallback, useMemo, useRef, useState } from 'react'
import { toast as sonnerToast } from 'sonner'
import { FeedbackContext } from '@/context/feedbackStore'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Toaster } from '@/components/ui/sonner'

// Proveedor de feedback: toasts (Sonner) y confirmaciones (AlertDialog de Shadcn).
// confirm(opciones) devuelve Promise<boolean>; requireText exige escribir una palabra para confirmar.
export function FeedbackProvider({ children }) {
  const [confirmState, setConfirmState] = useState(null) // { options, resolve }
  const [typed, setTyped] = useState('')
  const pending = useRef(null)

  const confirm = useCallback((options) => {
    setTyped('')
    return new Promise((resolve) => {
      pending.current = resolve
      setConfirmState({ options })
    })
  }, [])

  // Resuelve una sola vez: el clic en "Confirmar" y el cierre posterior no pueden competir.
  const closeConfirm = (result) => {
    pending.current?.(result)
    pending.current = null
    setConfirmState(null)
  }

  const value = useMemo(
    () => ({
      toast: {
        success: (msg) => sonnerToast.success(msg),
        error: (msg) => sonnerToast.error(msg),
      },
      confirm,
    }),
    [confirm],
  )

  const opts = confirmState?.options
  // Si la acción pide texto (requireText), el botón solo se activa cuando el texto coincide exactamente.
  const canConfirm = !opts?.requireText || typed === opts.requireText

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      <Toaster />

      <AlertDialog open={!!confirmState} onOpenChange={(open) => !open && closeConfirm(false)}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{opts?.title}</AlertDialogTitle>
            <AlertDialogDescription>{opts?.description}</AlertDialogDescription>
          </AlertDialogHeader>
          {opts?.requireText && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="confirm-text" className="font-normal">
                Escribe <strong>{opts.requireText}</strong> para confirmar
              </Label>
              <Input id="confirm-text" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => closeConfirm(false)}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant={opts?.destructive ? 'destructive' : 'default'}
              disabled={!canConfirm}
              onClick={() => closeConfirm(true)}
            >
              {opts?.confirmText ?? 'Confirmar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </FeedbackContext.Provider>
  )
}
