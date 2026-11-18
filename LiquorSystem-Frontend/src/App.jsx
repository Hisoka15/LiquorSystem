import { RouterProvider } from 'react-router-dom'
import { FeedbackProvider } from '@/components/feedback-provider'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider } from '@/context/AuthContext'
import { router } from '@/router'

export default function App() {
  return (
    <AuthProvider>
      <TooltipProvider>
        <FeedbackProvider>
          <RouterProvider router={router} />
        </FeedbackProvider>
      </TooltipProvider>
    </AuthProvider>
  )
}
