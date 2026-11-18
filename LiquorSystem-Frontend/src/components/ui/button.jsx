import { cva } from 'class-variance-authority'
import { Slot } from '@radix-ui/react-slot'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium h-9 px-4 transition-[color,background-color,border-color,box-shadow,transform] duration-150 outline-none active:scale-[0.98] hover:shadow-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100',
  {
    variants: {
      variant: {
        default: 'bg-blue-600 text-white hover:bg-blue-700 hover:shadow-md',
        outline: 'border border-input bg-background hover:border-slate-300 hover:bg-slate-100 hover:text-foreground',
        ghost: 'hover:bg-slate-100 hover:text-foreground hover:shadow-none',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/85 hover:shadow-md',
      },
    },
    defaultVariants: { variant: 'default' },
  },
)

export function Button({ className, variant, asChild = false, ...props }) {
  const Comp = asChild ? Slot : 'button'
  return <Comp className={cn(buttonVariants({ variant }), className)} {...props} />
}
