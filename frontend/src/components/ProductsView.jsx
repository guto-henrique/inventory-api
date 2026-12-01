import { useMemo, useState } from 'react'
import { movementsApi, productsApi } from '../services/api'
import { formatCurrency, getStockLevel } from '../utils/formatters'
import { Modal } from './Modal'

export function ProductsView({ products, categories, onRefresh, onNotify }) {
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [stockFilter, setStockFilter] = useState('ALL')

  // Product Form Modal (Create / Edit)
  const [productModal, setProductModal] = useState(null) // { mode: 'create' | 'edit', product? }
  const [formState, setFormState] = useState({
    name: '',
    price: '',
    stock_quantity: '0',
    category_id: '',
  })
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Quick Movement Modal (IN / OUT directly from product row)
  const [movementModal, setMovementModal] = useState(null) // { product, type: 'IN' | 'OUT' }
  const [movementQty, setMovementQty] = useState('1')
  const [movementError, setMovementError] = useState('')

  // Soft Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteError, setDeleteError] = useState('')

  const categoryMap = useMemo(() => {
    const map = {}
    for (const cat of categories) {
      map[cat.id] = cat.name
    }
    return map
  }, [categories])

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase()
    return products.filter((item) => {
      if (query && !item.name.toLowerCase().includes(query)) {
        return false
      }
      if (categoryFilter !== 'ALL' && String(item.category_id) !== categoryFilter) {
        return false
      }
      if (stockFilter === 'LOW' && (item.stock_quantity === 0 || item.stock_quantity >= 10)) {
        return false
      }
      if (stockFilter === 'EMPTY' && item.stock_quantity !== 0) {
        return false
      }
      return true
    })
  }, [products, search, categoryFilter, stockFilter])

  function openCreateModal() {
    setFormError('')
    setFormState({
      name: '',
      price: '',
      stock_quantity: '0',
      category_id: categories[0] ? String(categories[0].id) : '',
    })
    setProductModal({ mode: 'create' })
  }

  function openEditModal(product) {
    setFormError('')
    setFormState({
      name: product.name,
      price: String(product.price),
      stock_quantity: String(product.stock_quantity),
      category_id: String(product.category_id),
    })
    setProductModal({ mode: 'edit', product })
  }

  async function handleSaveProduct(event) {
    event.preventDefault()
    setFormError('')
    setSubmitting(true)

    try {
      if (productModal.mode === 'create') {
        await productsApi.create({
          name: formState.name,
          price: Number(formState.price),
          stock_quantity: Number(formState.stock_quantity),
          category_id: Number(formState.category_id),
        })
        onNotify('Produto cadastrado com sucesso.')
      } else {
        // PUT /products/{id} proíbe stock_quantity (extra='forbid' no backend)
        await productsApi.update(productModal.product.id, {
          name: formState.name,
          price: Number(formState.price),
          category_id: Number(formState.category_id),
        })
        onNotify('Dados do produto atualizados.')
      }

      setProductModal(null)
      await onRefresh()
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  function openMovementModal(product, type) {
    setMovementError('')
    setMovementQty('1')
    setMovementModal({ product, type })
  }

  async function handleConfirmMovement(event) {
    event.preventDefault()
    if (!movementModal) return

    setMovementError('')
    setSubmitting(true)

    try {
      await movementsApi.create({
        product_id: movementModal.product.id,
        type: movementModal.type,
        quantity: Number(movementQty),
      })
      const label = movementModal.type === 'IN' ? 'Entrada' : 'Saída'
      onNotify(`${label} registrada para "${movementModal.product.name}".`)
      setMovementModal(null)
      await onRefresh()
    } catch (err) {
      setMovementError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSoftDelete() {
    if (!deleteTarget) return
    setDeleteError('')
    setSubmitting(true)

    try {
      await productsApi.remove(deleteTarget.id)
      onNotify(`Produto "${deleteTarget.name}" desativado (soft delete).`)
      setDeleteTarget(null)
      await onRefresh()
    } catch (err) {
      setDeleteError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const parsedQty = Number(movementQty) || 0
  const projectedStock = movementModal
    ? movementModal.type === 'IN'
      ? movementModal.product.stock_quantity + parsedQty
      : movementModal.product.stock_quantity - parsedQty
    : 0

  return (
    <section className="panel" aria-label="Catálogo de Produtos e Saldo de Estoque">
      <div className="panel-toolbar">
        <div className="toolbar-filters">
          <input
            id="products-search-input"
            type="search"
            className="input-control search-input"
            placeholder="Buscar produto por nome..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            id="products-category-filter"
            className="select-control"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filtrar por categoria"
          >
            <option value="ALL">Todas as categorias</option>
            {categories.map((cat) => (
              <option key={cat.id} value={String(cat.id)}>
                {cat.name}
              </option>
            ))}
          </select>

          <div className="segmented-filter" role="group" aria-label="Filtro de nível de estoque">
            <button
              id="filter-stock-all"
              type="button"
              className={`segment-btn ${stockFilter === 'ALL' ? 'active' : ''}`}
              onClick={() => setStockFilter('ALL')}
            >
              Todos
            </button>
            <button
              id="filter-stock-low"
              type="button"
              className={`segment-btn ${stockFilter === 'LOW' ? 'active' : ''}`}
              onClick={() => setStockFilter('LOW')}
            >
              Estoque baixo (&lt; 10)
            </button>
            <button
              id="filter-stock-empty"
              type="button"
              className={`segment-btn ${stockFilter === 'EMPTY' ? 'active' : ''}`}
              onClick={() => setStockFilter('EMPTY')}
            >
              Sem estoque
            </button>
          </div>
        </div>

        <button
          id="open-create-product-btn"
          type="button"
          className="btn btn-primary"
          onClick={openCreateModal}
          disabled={categories.length === 0}
          title={categories.length === 0 ? 'Cadastre uma categoria primeiro' : 'Cadastrar produto'}
        >
          + Novo Produto
        </button>
      </div>

      {categories.length === 0 && (
        <div style={{ padding: '1rem 1.25rem 0' }}>
          <div className="alert-banner alert-info">
            <span>
              Nenhuma categoria cadastrada ainda. Acesse a aba <strong>Categorias</strong> para criar
              a primeira categoria antes de cadastrar produtos.
            </span>
          </div>
        </div>
      )}

      <div className="table-wrap">
        {filteredProducts.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-title">Nenhum produto ativo encontrado</p>
            <p>Ajuste os filtros de busca ou cadastre um novo item no catálogo.</p>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Produto</th>
                <th>Categoria</th>
                <th className="align-right">Preço Unit.</th>
                <th className="align-right">Saldo em Estoque</th>
                <th className="align-right">Operações</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((product) => {
                const level = getStockLevel(product.stock_quantity)
                return (
                  <tr key={product.id}>
                    <td className="mono" style={{ color: 'var(--ink-muted)' }}>
                      #{product.id}
                    </td>
                    <td style={{ fontWeight: 600 }}>{product.name}</td>
                    <td>
                      <span className="badge">
                        {categoryMap[product.category_id] || `Categoria #${product.category_id}`}
                      </span>
                    </td>
                    <td className="align-right tabular">{formatCurrency(product.price)}</td>
                    <td className="align-right">
                      <span className="stock-cell">
                        {level === 'empty' && <span className="badge badge-danger">Esgotado</span>}
                        {level === 'low' && <span className="badge badge-warning">Baixo</span>}
                        <strong className="tabular">{product.stock_quantity} un.</strong>
                      </span>
                    </td>
                    <td className="align-right">
                      <div className="row-actions">
                        <button
                          id={`product-in-btn-${product.id}`}
                          type="button"
                          className="btn btn-sm btn-in"
                          onClick={() => openMovementModal(product, 'IN')}
                        >
                          + Entrada
                        </button>
                        <button
                          id={`product-out-btn-${product.id}`}
                          type="button"
                          className="btn btn-sm btn-out"
                          onClick={() => openMovementModal(product, 'OUT')}
                        >
                          &minus; Saída
                        </button>
                        <button
                          id={`product-edit-btn-${product.id}`}
                          type="button"
                          className="btn btn-sm"
                          onClick={() => openEditModal(product)}
                        >
                          Editar
                        </button>
                        <button
                          id={`product-delete-btn-${product.id}`}
                          type="button"
                          className="btn btn-sm btn-ghost-danger"
                          onClick={() => {
                            setDeleteError('')
                            setDeleteTarget(product)
                          }}
                        >
                          Desativar
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal: Create / Edit Product */}
      {productModal && (
        <Modal
          id="product-form-modal"
          title={productModal.mode === 'create' ? 'Novo Produto' : `Editar Produto #${productModal.product.id}`}
          onClose={() => setProductModal(null)}
          footer={
            <>
              <button
                id="cancel-product-form-btn"
                type="button"
                className="btn"
                onClick={() => setProductModal(null)}
                disabled={submitting}
              >
                Cancelar
              </button>
              <button
                id="submit-product-form-btn"
                type="submit"
                form="product-form"
                className="btn btn-primary"
                disabled={submitting}
              >
                {submitting ? 'Salvando...' : 'Salvar Produto'}
              </button>
            </>
          }
        >
          <form id="product-form" onSubmit={handleSaveProduct} style={{ display: 'contents' }}>
            {formError && <div className="alert-banner alert-error">{formError}</div>}

            <div className="form-field">
              <label htmlFor="product-name-input" className="form-label">
                Nome do Produto
              </label>
              <input
                id="product-name-input"
                type="text"
                className="input-control"
                maxLength={100}
                required
                placeholder="Ex.: Teclado Mecânico ABNT2"
                value={formState.name}
                onChange={(e) => setFormState({ ...formState, name: e.target.value })}
              />
            </div>

            <div className="form-row">
              <div className="form-field">
                <label htmlFor="product-price-input" className="form-label">
                  Preço (R$)
                </label>
                <input
                  id="product-price-input"
                  type="number"
                  step="0.01"
                  min="0.01"
                  max="99999999.99"
                  required
                  className="input-control tabular"
                  placeholder="0.00"
                  value={formState.price}
                  onChange={(e) => setFormState({ ...formState, price: e.target.value })}
                />
              </div>

              <div className="form-field">
                <label htmlFor="product-category-select" className="form-label">
                  Categoria
                </label>
                <select
                  id="product-category-select"
                  className="select-control"
                  required
                  value={formState.category_id}
                  onChange={(e) => setFormState({ ...formState, category_id: e.target.value })}
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={String(cat.id)}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {productModal.mode === 'create' ? (
              <div className="form-field">
                <label htmlFor="product-initial-stock-input" className="form-label">
                  Saldo Inicial em Estoque
                </label>
                <input
                  id="product-initial-stock-input"
                  type="number"
                  min="0"
                  step="1"
                  required
                  className="input-control tabular"
                  value={formState.stock_quantity}
                  onChange={(e) => setFormState({ ...formState, stock_quantity: e.target.value })}
                />
                <span className="form-hint">
                  Após o cadastro, o saldo só poderá ser alterado via movimentações (IN / OUT).
                </span>
              </div>
            ) : (
              <div className="alert-banner alert-info">
                <span>
                  Saldo atual: <strong className="tabular">{productModal.product.stock_quantity} un.</strong> — Por
                  regra de negócio, o estoque não pode ser editado via <code>PUT /products</code>. Utilize{' '}
                  <strong>+ Entrada</strong> ou <strong>&minus; Saída</strong>.
                </span>
              </div>
            )}
          </form>
        </Modal>
      )}

      {/* Modal: Quick Stock Movement */}
      {movementModal && (
        <Modal
          id="quick-movement-modal"
          title={
            movementModal.type === 'IN'
              ? `Registrar Entrada — ${movementModal.product.name}`
              : `Registrar Saída — ${movementModal.product.name}`
          }
          onClose={() => setMovementModal(null)}
          footer={
            <>
              <button
                id="cancel-quick-movement-btn"
                type="button"
                className="btn"
                onClick={() => setMovementModal(null)}
                disabled={submitting}
              >
                Cancelar
              </button>
              <button
                id="confirm-quick-movement-btn"
                type="submit"
                form="quick-movement-form"
                className={`btn ${movementModal.type === 'IN' ? 'btn-primary' : 'btn-danger'}`}
                disabled={submitting}
              >
                {submitting
                  ? 'Registrando...'
                  : movementModal.type === 'IN'
                    ? 'Confirmar Entrada'
                    : 'Confirmar Saída'}
              </button>
            </>
          }
        >
          <form id="quick-movement-form" onSubmit={handleConfirmMovement} style={{ display: 'contents' }}>
            {movementError && <div className="alert-banner alert-error">{movementError}</div>}

            <div className="form-field">
              <label htmlFor="quick-movement-qty-input" className="form-label">
                Quantidade ({movementModal.type})
              </label>
              <input
                id="quick-movement-qty-input"
                type="number"
                min="1"
                step="1"
                required
                autoFocus
                className="input-control tabular"
                value={movementQty}
                onChange={(e) => setMovementQty(e.target.value)}
              />
            </div>

            <div className={`projection-box ${projectedStock < 0 ? 'invalid' : ''}`}>
              <span>Projeção de saldo pós-movimentação:</span>
              <strong className="tabular">
                {movementModal.product.stock_quantity} un. &rarr; {projectedStock} un.
              </strong>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal: Soft Delete Product */}
      {deleteTarget && (
        <Modal
          id="delete-product-modal"
          title="Desativar Produto (Soft Delete)"
          onClose={() => setDeleteTarget(null)}
          footer={
            <>
              <button
                id="cancel-delete-product-btn"
                type="button"
                className="btn"
                onClick={() => setDeleteTarget(null)}
                disabled={submitting}
              >
                Cancelar
              </button>
              <button
                id="confirm-delete-product-btn"
                type="button"
                className="btn btn-danger"
                onClick={handleSoftDelete}
                disabled={submitting}
              >
                {submitting ? 'Desativando...' : 'Desativar Produto'}
              </button>
            </>
          }
        >
          {deleteError && <div className="alert-banner alert-error">{deleteError}</div>}
          <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
            Deseja desativar <strong>{deleteTarget.name}</strong>?
          </p>
          <div className="alert-banner alert-info">
            <span>
              O registro receberá <code>active = false</code> no banco: deixará de aparecer no catálogo ativo e
              bloqueará novas movimentações (<code>409 Conflict</code>), preservando todo o histórico contábil.
            </span>
          </div>
        </Modal>
      )}
    </section>
  )
}
