import { cva } from 'class-variance-authority'
import { cn } from '@/lib/utils'

// Colores semánticos con texto oscuro sobre fondo claro (contraste ≥ 4.5:1).
const badgeVariants = cva(
  'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
  {
    variants: {
      variant: {
        success: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
        warning: 'bg-amber-50 text-amber-800 ring-amber-600/20',
        destructive: 'bg-red-50 text-red-700 ring-red-600/20',
        neutral: 'bg-muted text-muted-foreground ring-border',
        info: 'bg-indigo-50 text-indigo-800 ring-indigo-600/20',
      },
    },
    defaultVariants: { variant: 'neutral' },
  },
)

export function Badge({ className, variant, ...props }) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}
