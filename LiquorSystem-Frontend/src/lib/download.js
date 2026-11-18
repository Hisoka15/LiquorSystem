// Descarga un Blob como archivo sin dependencias externas.
export function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

// CSV con ';' y BOM UTF-8: Excel y LibreOffice en configuración española lo abren bien.
const cell = (value) => {
  let s = value == null ? '' : String(value)
  // Evita que Excel interprete una celda como fórmula (inyección de fórmulas).
  if (/^[=+\-@]/.test(s)) s = `'${s}`
  return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function downloadCsv(filename, headers, rows) {
  const lines = [headers, ...rows].map((row) => row.map(cell).join(';'))
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  downloadBlob(filename, blob)
}
