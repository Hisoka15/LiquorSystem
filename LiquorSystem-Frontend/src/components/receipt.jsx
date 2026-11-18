import { createPortal } from 'react-dom'
import { money } from '@/lib/format'

// Contenido del comprobante: el mismo para pantalla y para impresión.
export function ReceiptBody({ sale }) {
  return (
    <div className="flex flex-col gap-2 text-sm">
      <div className="text-center">
        <p className="font-semibold">LiquorSystem</p>
        <p>Factura de venta #{sale.id}</p>
        <p>{sale.date_bill}</p>
        <p>Atendido por: {sale.user?.name ?? '—'}</p>
      </div>
      <p>Cliente: {sale.client}</p>
      <table className="w-full">
        <thead className="border-b border-border text-left">
          <tr>
            <th className="py-1">Producto</th>
            <th className="py-1 text-right">Cant.</th>
            <th className="py-1 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {sale.details.map((d) => (
            <tr key={d.id}>
              <td className="py-1">{d.product?.name}</td>
              <td className="py-1 text-right">{d.quantity}</td>
              <td className="py-1 text-right">{money(d.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex justify-between border-t border-border pt-2 font-semibold">
        <span>Total</span>
        <span>{money(sale.total)}</span>
      </div>
    </div>
  )
}

// Copia para imprimir montada directamente en body: la regla @media print de index.css
// oculta todo lo demás (app y diálogos) y deja solo #receipt.
export function PrintableReceipt({ sale }) {
  return createPortal(
    <div id="receipt" className="hidden print:block">
      <ReceiptBody sale={sale} />
    </div>,
    document.body,
  )
}
