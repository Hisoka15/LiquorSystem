import { createContext, useContext } from 'react'

export const FeedbackContext = createContext(null)

// toast.success / toast.error para avisos flotantes; confirm(opciones) devuelve Promise<boolean>.
export function useFeedback() {
  const ctx = useContext(FeedbackContext)
  if (!ctx) throw new Error('useFeedback debe usarse dentro de FeedbackProvider')
  return ctx
}
