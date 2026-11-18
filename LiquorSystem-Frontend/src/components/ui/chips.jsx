import { cn } from '@/lib/utils'

// Filtros rápidos de un toque. aria-pressed indica cuál está activo.
export function FilterChips({ label, options, value, onChange }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const active = value === o.value
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'h-8 cursor-pointer rounded-full border px-3 text-sm transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring',
              active ? 'border-blue-200 bg-blue-50 font-medium text-blue-700 hover:bg-blue-100' : 'border-input bg-background hover:border-slate-300 hover:bg-slate-100',
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
