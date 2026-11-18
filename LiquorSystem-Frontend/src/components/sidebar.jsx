import { LogOut } from 'lucide-react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/authStore'
import { NAV_SECTIONS } from '@/lib/nav'
import { cn } from '@/lib/utils'

// Contenido del menú: lo usan el sidebar fijo (desde md) y el diálogo deslizable (móvil).
function MenuContent({ onNavigate }) {
  const { user, signOut, hasPermission } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await signOut()
    navigate('/login', { replace: true })
  }

  const sections = NAV_SECTIONS
    .map((s) => ({ ...s, items: s.items.filter((i) => !i.permission || hasPermission(i.permission)) }))
    .filter((s) => s.items.length > 0)

  const initials = (user?.name ?? '?')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()

  return (
    <>
      <div className="flex items-center gap-3 border-b border-zinc-800 p-5">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-zinc-700 font-semibold text-zinc-100">
          {initials}
        </div>
        <div className="min-w-0">
          <p className="truncate font-medium text-zinc-100">{user?.name}</p>
          <p className="truncate text-xs text-zinc-400">{user?.role}</p>
        </div>
      </div>

      <nav aria-label="Principal" className="flex flex-1 flex-col gap-6 overflow-y-auto p-4">
        {sections.map((section) => (
          <div key={section.title} className="flex flex-col gap-1">
            <p className="px-3 pb-1 text-xs font-medium uppercase tracking-wide text-zinc-400">{section.title}</p>
            {section.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'group relative flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-zinc-400',
                    // Activo: fondo sólido + barra azul a la izquierda. Hover: fondo translúcido distinto.
                    isActive
                      ? 'bg-zinc-800 font-medium text-white before:absolute before:inset-y-1.5 before:left-0 before:w-1 before:rounded-full before:bg-blue-500'
                      : 'text-zinc-300 hover:bg-white/10 hover:text-white',
                  )
                }
              >
                <item.icon className="size-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none" />
                {item.label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="border-t border-zinc-800 p-4">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm outline-none transition-colors duration-150 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-zinc-400"
        >
          <LogOut className="size-4" /> Cerrar sesión
        </button>
      </div>
    </>
  )
}

// Desktop (md+): sidebar fijo a la izquierda, igual que antes.
// Móvil: un <dialog> modal (Escape, foco y fondo inerte nativos) que se abre desde la barra superior.
export function Sidebar({ dialogRef }) {
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-zinc-900 text-zinc-300 md:flex">
        <MenuContent />
      </aside>

      <dialog
        ref={dialogRef}
        id="app-menu"
        aria-label="Menú de navegación"
        // Un clic en el fondo (el propio <dialog>, no su contenido) cierra el menú.
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-64 max-w-[85vw] border-0 bg-zinc-900 p-0 text-zinc-300 backdrop:bg-black/50 transition-transform duration-200 ease-out starting:-translate-x-full open:translate-x-0 motion-reduce:transition-none md:hidden"
      >
        <div className="flex h-full flex-col">
          <MenuContent onNavigate={() => dialogRef.current?.close()} />
        </div>
      </dialog>
    </>
  )
}
