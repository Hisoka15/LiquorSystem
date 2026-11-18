import { Menu } from 'lucide-react'
import { useRef } from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar } from '@/components/sidebar'

// Desde md: sidebar fijo a la izquierda y contenido a su derecha.
// En móvil: barra superior con botón que abre el mismo menú como diálogo.
export function AppLayout() {
  const menuRef = useRef(null)

  return (
    <div className="min-h-screen bg-muted/40">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 bg-zinc-900 px-4 text-zinc-100 md:hidden">
        <button
          type="button"
          aria-label="Abrir menú"
          aria-haspopup="dialog"
          aria-controls="app-menu"
          onClick={() => menuRef.current?.showModal()}
          className="flex size-9 cursor-pointer items-center justify-center rounded-md outline-none hover:bg-zinc-800 focus-visible:ring-2 focus-visible:ring-zinc-400"
        >
          <Menu className="size-5" />
        </button>
        <span className="font-semibold">LiquorSystem</span>
      </header>

      <Sidebar dialogRef={menuRef} />
      <main className="min-h-screen p-4 sm:p-6 md:pl-72">
        <Outlet />
      </main>
    </div>
  )
}
