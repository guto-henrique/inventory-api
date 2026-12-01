const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

const DOMAIN_ERROR_MAP = {
  'Category not found': 'Categoria não encontrada.',
  'Product not found': 'Produto não encontrado (ou já desativado).',
  'Movement not found': 'Movimentação não encontrada.',
  'Insufficient stock': 'Estoque insuficiente para realizar esta saída (409 Conflict).',
  'Product is inactive': 'Operação bloqueada: o produto está inativo (soft delete).',
  'Cannot delete category with linked products':
    'Não é possível excluir uma categoria que possui produtos vinculados (ativos ou no histórico).',
  'Cannot delete: stock would become negative':
    'Estorno bloqueado: remover esta entrada deixaria o estoque atual negativo (409 Conflict).',
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

function parseErrorDetail(detail, status) {
  if (typeof detail === 'string') {
    return DOMAIN_ERROR_MAP[detail] || detail
  }

  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0]
    const field = first.loc?.[first.loc.length - 1]
    return field
      ? `Erro de validação no campo "${field}": ${first.msg}`
      : `Dados inválidos (HTTP ${status}).`
  }

  return `Erro inesperado na comunicação com a API (HTTP ${status}).`
}

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  })

  if (!response.ok) {
    let payload = null
    try {
      payload = await response.json()
    } catch {
      // ignore non-JSON error body
    }
    throw new ApiError(parseErrorDetail(payload?.detail, response.status), response.status)
  }

  if (response.status === 204) {
    return null
  }

  return response.json()
}

export const categoriesApi = {
  list: () => request('/categories/'),
  create: (data) => request('/categories/', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => request(`/categories/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  remove: (id) => request(`/categories/${id}`, { method: 'DELETE' }),
}

export const productsApi = {
  list: () => request('/products/'),
  create: (data) => request('/products/', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => request(`/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  remove: (id) => request(`/products/${id}`, { method: 'DELETE' }),
}

export const movementsApi = {
  list: () => request('/movements/'),
  create: (data) => request('/movements/', { method: 'POST', body: JSON.stringify(data) }),
  remove: (id) => request(`/movements/${id}`, { method: 'DELETE' }),
}
