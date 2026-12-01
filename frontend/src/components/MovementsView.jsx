import { useMemo, useState } from 'react'
import { movementsApi } from '../services/api'
import { formatDateTime } from '../utils/formatters'
import { Modal } from './Modal'

export function MovementsView({ movements, products, onRefresh, onNotify }) {
  const [typeFilter, setTypeFilter] = useState('ALL')
  const [productFilter, setProductFilter] = useState('ALL')

  // Create Movement Modal
  const [createOpen, setCreateOpen] = useState(false)
  const [formState, setFormState] = useState({
    product_id: '',
    type: 'IN',
    quantity: '1',
  })
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Revert / Delete Movement Modal
  const [revertTarget, setRevertTarget] = useState(null)
  const [revertError, setRevertError] = useState('')

  const productMap = useMemo(() => {
    const map = {}
    for (const prod of products) {
      map[prod.id] = prod
    }
    return map
  }, [products])

  const sortedAndFiltered = useMemo(() => {
    return [...movements]
      .sort((a, b) => b.id - a.id)
      .filter((mov) => {
        if (typeFilter !== 'ALL' && mov.type !== typeFilter) return false
        if (productFilter !== 'ALL' && String(mov.product_id) !== productFilter) return false
        return true
      })
  }, [movements, typeFilter, productFilter])

  function openCreateMovement() {
    setFormError('')
    setFormState({
      product_id: products[0] ? String(products[0].id) : '',
      type: 'IN',
      quantity: '1',
    })
    setCreateOpen(true)
  }

  async function handleCreateMovement(event) {
    event.preventDefault()
    setFormError('')
    setSubmitting(true)

    try {
      await movementsApi.create({
        product_id: Number(formState.product_id),
        type: formState.type,
        quantity: Number(formState.quantity),
      })
      onNotify('Movimentação registrada no livro-razão.')
      setCreateOpen(false)
      await onRefresh()
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleRevertMovement() {
    if (!revertTarget) return
    setRevertError('')
    setSubmitting(true)

    try {
      await movementsApi.remove(revertTarget.id)
      onNotify(`Movimentação #${revertTarget.id} estornada e estoque recalculado.`)
      setRevertTarget(null)
      await onRefresh()
    } catch (err) {
      setRevertError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="panel" aria-label="Livro-Razão de Movimentações de Estoque">
      <div className="panel-toolbar">
        <div className="toolbar-filters">
          <div className="segmented-filter" role="group" aria-label="Filtrar tipo de movimentação">
            <button
              id="filter-mov-all"
              type="button"
              className={`segment-btn ${typeFilter === 'ALL' ? 'active' : ''}`}
              onClick={() => setTypeFilter('ALL')}
            >
              Todas
            </button>
            <button
              id="filter-mov-in"
              type="button"
              className={`segment-btn ${typeFilter === 'IN' ? 'active' : ''}`}
              onClick={() => setTypeFilter('IN')}
            >
              Entradas (IN)
            </button>
            <button
              id="filter-mov-out"
              type="button"
              className={`segment-btn ${typeFilter === 'OUT' ? 'active' : ''}`}
              onClick={() => setTypeFilter('OUT')}
            >
              Saídas (OUT)
            </button>
          </div>

          <select
            id="movements-product-filter"
            className="select-control"
            value={productFilter}
            onChange={(e) => setProductFilter(e.target.value)}
            aria-label="Filtrar movimentações por produto"
          >
            <option value="ALL">Todos os produtos ativos</option>
            {products.map((prod) => (
              <option key={prod.id} value={String(prod.id)}>
                {prod.name} (Saldo: {prod.stock_quantity})
              </option>
            ))}
          </select>
        </div>

        <button
          id="open-create-movement-btn"
          type="button"
          className="btn btn-primary"
          onClick={openCreateMovement}
          disabled={products.length === 0}
        >
          + Registrar Movimentação
        </button>
      </div>

      <div className="table-wrap">
        {sortedAndFiltered.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-title">Nenhuma movimentação encontrada</p>
            <p>As entradas e saídas de estoque aparecem aqui em ordem cronológica inversa.</p>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Data / Hora</th>
                <th>Produto</th>
                <th>Tipo</th>
                <th className="align-right">Quantidade</th>
                <th className="align-right">Auditoria</th>
              </tr>
            </thead>
            <tbody>
              {sortedAndFiltered.map((mov) => {
                const activeProduct = productMap[mov.product_id]
                const isEntry = mov.type === 'IN'
                return (
                  <tr key={mov.id}>
                    <td className="mono" style={{ color: 'var(--ink-muted)' }}>
                      #{mov.id}
                    </td>
                    <td className="tabular" style={{ color: 'var(--ink-secondary)' }}>
                      {formatDateTime(mov.date)}
                    </td>
                    <td>
                      {activeProduct ? (
                        <span style={{ fontWeight: 600 }}>{activeProduct.name}</span>
                      ) : (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                          <span style={{ color: 'var(--ink-muted)' }}>Produto #{mov.product_id}</span>
                          <span className="badge badge-warning">Inativo</span>
                        </span>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${isEntry ? 'badge-in' : 'badge-out'}`}>
                        {isEntry ? 'ENTRADA (IN)' : 'SAÍDA (OUT)'}
                      </span>
                    </td>
                    <td
                      className="align-right tabular"
                      style={{
                        fontWeight: 600,
                        color: isEntry ? 'var(--in-text)' : 'var(--out-text)',
                      }}
                    >
                      {isEntry ? `+${mov.quantity}` : `-${mov.quantity}`} un.
                    </td>
                    <td className="align-right">
                      <div className="row-actions">
                        <button
                          id={`revert-movement-btn-${mov.id}`}
                          type="button"
                          className="btn btn-sm btn-ghost-danger"
                          onClick={() => {
                            setRevertError('')
                            setRevertTarget(mov)
                          }}
                        >
                          Estornar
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

      {/* Modal: New Movement */}
      {createOpen && (
        <Modal
          id="create-movement-modal"
          title="Registrar Movimentação de Estoque"
          onClose={() => setCreateOpen(false)}
          footer={
            <>
              <button
                id="cancel-create-movement-btn"
                type="button"
                className="btn"
                onClick={() => setCreateOpen(false)}
                disabled={submitting}
              >
                Cancelar
              </button>
              <button
                id="submit-create-movement-btn"
                type="submit"
                form="create-movement-form"
                className="btn btn-primary"
                disabled={submitting}
              >
                {submitting ? 'Processando...' : 'Confirmar Registro'}
              </button>
            </>
          }
        >
          <form id="create-movement-form" onSubmit={handleCreateMovement} style={{ display: 'contents' }}>
            {formError && <div className="alert-banner alert-error">{formError}</div>}

            <div className="form-field">
              <label htmlFor="movement-product-select" className="form-label">
                Produto Ativo
              </label>
              <select
                id="movement-product-select"
                className="select-control"
                required
                value={formState.product_id}
                onChange={(e) => setFormState({ ...formState, product_id: e.target.value })}
              >
                {products.map((prod) => (
                  <option key={prod.id} value={String(prod.id)}>
                    #{prod.id} — {prod.name} (Saldo atual: {prod.stock_quantity} un.)
                  </option>
                ))}
              </select>
            </div>

            <div className="form-row">
              <div className="form-field">
                <label htmlFor="movement-type-select" className="form-label">
                  Tipo de Operação
                </label>
                <select
                  id="movement-type-select"
                  className="select-control"
                  value={formState.type}
                  onChange={(e) => setFormState({ ...formState, type: e.target.value })}
                >
                  <option value="IN">Entrada (+ IN)</option>
                  <option value="OUT">Saída (- OUT)</option>
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="movement-qty-input" className="form-label">
                  Quantidade
                </label>
                <input
                  id="movement-qty-input"
                  type="number"
                  min="1"
                  step="1"
                  required
                  className="input-control tabular"
                  value={formState.quantity}
                  onChange={(e) => setFormState({ ...formState, quantity: e.target.value })}
                />
              </div>
            </div>

            <div className="alert-banner alert-info">
              <span>
                Movimentações são <strong>imutáveis</strong> (não possuem rota <code>PUT</code>) e aplicam lock
                pessimista (<code>SELECT ... FOR UPDATE</code>) no PostgreSQL para evitar condições de corrida.
              </span>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal: Revert Movement */}
      {revertTarget && (
        <Modal
          id="revert-movement-modal"
          title={`Estornar Movimentação #${revertTarget.id}`}
          onClose={() => setRevertTarget(null)}
          footer={
            <>
              <button
                id="cancel-revert-movement-btn"
                type="button"
                className="btn"
                onClick={() => setRevertTarget(null)}
                disabled={submitting}
              >
                Cancelar
              </button>
              <button
                id="confirm-revert-movement-btn"
                type="button"
                className="btn btn-danger"
                onClick={handleRevertMovement}
                disabled={submitting}
              >
                {submitting ? 'Estornando...' : 'Confirmar Estorno'}
              </button>
            </>
          }
        >
          {revertError && <div className="alert-banner alert-error">{revertError}</div>}
          <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
            Ao excluir esta movimentação do tipo <strong>{revertTarget.type}</strong> ({revertTarget.quantity}{' '}
            un.), a API reverterá automaticamente o efeito no saldo do produto:
          </p>
          <div className="alert-banner alert-info">
            <span>
              {revertTarget.type === 'IN'
                ? `Serão subtraídas ${revertTarget.quantity} unidades do estoque atual. Se o estoque ficar negativo, a API bloqueará com 409 Conflict.`
                : `Serão devolvidas +${revertTarget.quantity} unidades ao saldo atual do produto.`}
            </span>
          </div>
        </Modal>
      )}
    </section>
  )
}
