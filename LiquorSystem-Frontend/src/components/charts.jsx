// Gráficos simples con Tailwind (sin librerías). Cada uno recibe datos ya calculados.
// Paleta: azul para ventas (confiable, financiero), gris suave para referencias, sin negro sólido.
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

// Paleta categórica armónica para comparar series distintas (cajeros, etc.).
const CATEGORICAL = ['bg-blue-600', 'bg-sky-500', 'bg-violet-500']

// Barras verticales: [{ label, value, display }]. Cada barra muestra su valor exacto en un tooltip de Shadcn.
export function ColumnChart({ data }) {
  const max = Math.max(...data.map((d) => d.value), 1)
  return (
    <div className="flex h-48 items-end justify-center gap-3">
      {data.map((d) => (
        <div key={d.label} className="flex h-full max-w-[72px] flex-1 flex-col items-center justify-end gap-1">
          <span className="text-xs tabular-nums text-muted-foreground">{d.display}</span>
          <Tooltip>
            <TooltipTrigger asChild>
              {d.value > 0 ? (
                <div
                  tabIndex={0}
                  aria-label={`${d.label}: ${d.display}`}
                  className="w-full rounded-t-md bg-blue-600 outline-none transition-[background-color,box-shadow] duration-150 hover:bg-blue-500 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                  style={{ height: `${(d.value / max) * 100}%`, minHeight: '4px' }}
                />
              ) : (
                // Sin ventas: línea base sutil para mantener la referencia del eje.
                <div
                  tabIndex={0}
                  aria-label={`${d.label}: ${d.display}`}
                  className="h-[3px] w-full rounded-t-sm bg-slate-200 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              )}
            </TooltipTrigger>
            <TooltipContent>{d.label}: {d.display}</TooltipContent>
          </Tooltip>
          <span className="text-xs">{d.label}</span>
        </div>
      ))}
    </div>
  )
}

// Barra apilada: [{ label, value, className }]
export function StackedBar({ segments }) {
  const total = segments.reduce((sum, s) => sum + s.value, 0)
  return (
    <div className="flex flex-col gap-3">
      <div className="flex h-5 w-full overflow-hidden rounded-full bg-slate-100">
        {total > 0 &&
          segments.map((s) =>
            s.value > 0 ? (
              <div key={s.label} className={`${s.className} transition-[width] duration-300 motion-reduce:transition-none`} style={{ width: `${(s.value / total) * 100}%` }} title={`${s.label}: ${s.value}`} />
            ) : null,
          )}
      </div>
      <ul className="flex flex-col gap-1 text-sm">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <span className={`inline-block size-3 rounded-sm ${s.className}`} />
              {s.label}
            </span>
            <span className="tabular-nums text-muted-foreground">
              {s.value} · {total > 0 ? Math.round((s.value / total) * 100) : 0}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// Barras horizontales sobre riel gris suave: [{ label, value, display }]
export function BarList({ data }) {
  const max = Math.max(...data.map((d) => d.value), 1)
  return (
    <ul className="flex flex-col gap-3 text-sm">
      {data.map((d, i) => (
        <li key={d.label} className="group flex flex-col gap-1 rounded-md px-1 py-0.5 transition-colors duration-150 hover:bg-slate-50">
          <div className="flex justify-between gap-2">
            <span className="font-medium">{d.label}</span>
            <span className="tabular-nums text-muted-foreground">{d.display}</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-[width,filter] duration-500 group-hover:brightness-110 motion-reduce:transition-none ${CATEGORICAL[i % CATEGORICAL.length]}`}
              style={{ width: `${(d.value / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}
