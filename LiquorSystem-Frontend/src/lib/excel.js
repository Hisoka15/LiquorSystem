import * as XLSX from 'xlsx'

// Exporta filas (objetos cuyas claves son los encabezados de columna) a un .xlsx con anchos legibles.
export function exportToExcel(data, filename, sheetName = 'Datos') {
  const sheet = XLSX.utils.json_to_sheet(data)
  const headers = Object.keys(data[0] ?? {})
  sheet['!cols'] = headers.map((h) => ({ wch: Math.max(h.length, ...data.map((r) => String(r[h] ?? '').length)) + 2 }))
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, sheet, sheetName)
  XLSX.writeFile(book, filename)
}
