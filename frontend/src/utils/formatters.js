const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function formatCurrency(value) {
  const numeric = Number(value)
  if (Number.isNaN(numeric)) return 'R$ 0,00'
  return brlFormatter.format(numeric)
}

export function formatDateTime(isoString) {
  if (!isoString) return '—'
  const normalized = isoString.endsWith('Z') ? isoString : `${isoString}Z`
  const date = new Date(normalized)
  if (Number.isNaN(date.getTime())) return isoString
  return dateFormatter.format(date)
}

export function getStockLevel(quantity) {
  if (quantity === 0) return 'empty'
  if (quantity < 10) return 'low'
  return 'ok'
}
