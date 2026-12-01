import { useMemo, useState } from 'react'
import { categoriesApi } from '../services/api'
import { Modal } from './Modal'

export function CategoriesView({ categories, products, onRefresh, onNotify }) {
  const [modalData, setModalData] = useState(null) // { mode: 'create' | 'edit', category? }
  const [nameInput, setNameInput] = useState('')
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteError, setDeleteError] = useState('')

  const activeCountByCategory = useMemo(() => {
    const counts = {}
    for (const prod of products) {
      counts[prod.category_id] = (counts[prod.category_id] || 0) + 1
    }
    return counts
  }, [products])

  function openCreate() {
    setFormError('')
    setNameInput('')
    setModalData({ mode: 'create' })
  }

  function openEdit(category) {
    setFormError('')
    setNameInput(category.name)
    setModalData({ mode: 'edit', category })
  }

  async function handleSave(event) {
    event.preventDefault()
    setFormError('')
    setSubmitting(true)

    try {
      if (modalData.mode === 'create') {
        await categoriesApi.create({ name: nameInput })
        onNotify('Categoria criada com sucesso.')
      } else {
        await categoriesApi.update(modalData.category.id, { name: nameInput })
        onNotify('Categoria renomeada com sucesso.')
      }
      setModalData(null)
      await onRefresh()
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    setDeleteError('')
    setSubmitting(true)

    try {
      await categoriesApi.remove(deleteTarget.id)
      onNotify(`Categoria "${deleteTarget.name}" excluída.`)
      setDeleteTarget(null)
      await onRefresh()
    } catch (err) {
      setDeleteError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="panel" aria-label="Gerenciamento de Categorias">
      <div className="panel-toolbar">
        <div className="toolbar-filters">
          <span style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
            Categorias organizam o catálogo e bloqueiam exclusão caso possuam produtos vinculados (
            <code>409 Conflict</code>).
          </span>
        </div>

        <button id="open-create-category-btn" type="button" className="btn btn-primary" onClick={openCreate}>
          + Nova Categoria
        </button>
      </div>

      <div className="table-wrap">
        {categories.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-title">Nenhuma categoria cadastrada</p>
            <p>Crie categorias (ex.: Eletrônicos, Periféricos, Redes) para organizar seus produtos.</p>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Nome da Categoria</th>
                <th className="align-right">Produtos Ativos</th>
                <th className="align-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((category) => {
                const count = activeCountByCategory[category.id] || 0
                return (
                  <tr key={category.id}>
                    <td className="mono" style={{ color: 'var(--ink-muted)' }}>
                      #{category.id}
                    </td>
                    <td style={{ fontWeight: 600 }}>{category.name}</td>
                    <td className="align-right">
                      <span className="badge tabular">{count} ativo(s)</span>
                    </td>
                    <td className="align-right">
                      <div className="row-actions">
                        <button
                          id={`edit-category-btn-${category.id}`}
                          type="button"
                          className="btn btn-sm"
                          onClick={() => openEdit(category)}
                        >
                          Renomear
                        </button>
                        <button
                          id={`delete-category-btn-${category.id}`}
                          type="button"
                          className="btn btn-sm btn-ghost-danger"
                          onClick={() => {
                            setDeleteError('')
                            setDeleteTarget(category)
                          }}
                        >
                          Excluir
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

      {/* Modal: Create / Edit Category */}
      {modalData && (
        <Modal
          id="category-form-modal"
          title={modalData.mode === 'create' ? 'Nova Categoria' : `Renomear Categoria #${modalData.category.id}`}
          onClose={() => setModalData(null)}
          footer={
            <>
              <button
                id="cancel-category-form-btn"
                type="button"
                className="btn"
                onClick={() => setModalData(null)}
                disabled={submitting}
              >
                Cancelar
              </button>
              <button
                id="submit-category-form-btn"
                type="submit"
                form="category-form"
                className="btn btn-primary"
                disabled={submitting}
              >
                {submitting ? 'Salvando...' : 'Salvar'}
              </button>
            </>
          }
        >
          <form id="category-form" onSubmit={handleSave} style={{ display: 'contents' }}>
            {formError && <div className="alert-banner alert-error">{formError}</div>}

            <div className="form-field">
              <label htmlFor="category-name-input" className="form-label">
                Nome (máx. 50 caracteres)
              </label>
              <input
                id="category-name-input"
                type="text"
                className="input-control"
                maxLength={50}
                required
                autoFocus
                placeholder="Ex.: Periféricos"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
              />
            </div>
          </form>
        </Modal>
      )}

      {/* Modal: Delete Category */}
      {deleteTarget && (
        <Modal
          id="delete-category-modal"
          title="Excluir Categoria"
          onClose={() => setDeleteTarget(null)}
          footer={
            <>
              <button
                id="cancel-delete-category-btn"
                type="button"
                className="btn"
                onClick={() => setDeleteTarget(null)}
                disabled={submitting}
              >
                Fechar
              </button>
              <button
                id="confirm-delete-category-btn"
                type="button"
                className="btn btn-danger"
                onClick={handleDelete}
                disabled={submitting}
              >
                {submitting ? 'Excluindo...' : 'Confirmar Exclusão'}
              </button>
            </>
          }
        >
          {deleteError && <div className="alert-banner alert-error">{deleteError}</div>}
          <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
            Tem certeza que deseja excluir permanentemente a categoria <strong>{deleteTarget.name}</strong>?
          </p>
        </Modal>
      )}
    </section>
  )
}
