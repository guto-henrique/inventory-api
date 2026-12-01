import { useCallback, useEffect, useMemo, useState } from 'react'
import { CategoriesView } from './components/CategoriesView'
import { MovementsView } from './components/MovementsView'
import { ProductsView } from './components/ProductsView'
import { categoriesApi, movementsApi, productsApi } from './services/api'
import { formatCurrency } from './utils/formatters'

export default function App() {
  const [activeTab, setActiveTab] = useState('products')
  const [categories, setCategories] = useState([])
  const [products, setProducts] = useState([])
  const [movements, setMovements] = useState([])

  const [loading, setLoading] = useState(true)
  const [apiOnline, setApiOnline] = useState(true)
  const [globalError, setGlobalError] = useState('')
  const [toasts, setToasts] = useState([])

  const notify = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random()
    setToasts((prev) => [...prev, { id, message, type }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id))
    }, 3600)
  }, [])

  const refreshWorkspace = useCallback(async () => {
    setLoading(true)
    setGlobalError('')
    try {
      const [cats, prods, movs] = await Promise.all([
        categoriesApi.list(),
        productsApi.list(),
        movementsApi.list(),
      ])
      setCategories(cats)
      setProducts(prods)
      setMovements(movs)
      setApiOnline(true)
    } catch (err) {
      setApiOnline(false)
      setGlobalError(
        err.message || 'Não foi possível conectar à API FastAPI. Verifique se o backend está em execução.'
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true

    Promise.all([categoriesApi.list(), productsApi.list(), movementsApi.list()])
      .then(([cats, prods, movs]) => {
        if (!active) return
        setCategories(cats)
        setProducts(prods)
        setMovements(movs)
        setApiOnline(true)
        setGlobalError('')
      })
      .catch((err) => {
        if (!active) return
        setApiOnline(false)
        setGlobalError(
          err.message || 'Não foi possível conectar à API FastAPI. Verifique se o backend está em execução.'
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const metrics = useMemo(() => {
    let totalUnits = 0
    let totalValuation = 0
    let lowStockCount = 0

    for (const prod of products) {
      totalUnits += prod.stock_quantity
      totalValuation += Number(prod.price) * prod.stock_quantity
      if (prod.stock_quantity < 10) {
        lowStockCount += 1
      }
    }

    return {
      activeProducts: products.length,
      totalUnits,
      totalValuation,
      lowStockCount,
      totalMovements: movements.length,
    }
  }, [products, movements])

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-group">
            <span className="brand-mark" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                  d="M4 8.5L12 4l8 4.5v7L12 20l-8-4.5v-7z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path
                  d="M4 8.5L12 13l8-4.5M12 13v7"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <div>
              <h1 className="brand-title">Gestão de Inventário</h1>
              <p className="brand-subtitle">Catálogo, Controle Contábil de Estoque &amp; Auditoria</p>
            </div>
          </div>

          <div className="topbar-actions">
            <span className={`status-indicator ${apiOnline ? 'online' : 'offline'}`}>
              <span className="status-dot" />
              {apiOnline ? 'API Conectada' : 'API Indisponível'}
            </span>

            <button
              id="refresh-workspace-btn"
              type="button"
              className="btn"
              onClick={refreshWorkspace}
              disabled={loading}
            >
              {loading ? 'Sincronizando...' : 'Atualizar'}
            </button>
          </div>
        </div>
      </header>

      <main className="workspace">
        {globalError && (
          <div className="alert-banner alert-error" role="alert">
            <span>{globalError}</span>
            <button id="retry-connection-btn" type="button" className="btn btn-sm" onClick={refreshWorkspace}>
              Tentar novamente
            </button>
          </div>
        )}

        <section className="kpi-strip" aria-label="Indicadores Operacionais de Estoque">
          <div className="kpi-item">
            <span className="kpi-label">Produtos Ativos</span>
            <span className="kpi-value">{metrics.activeProducts}</span>
            <span className="kpi-caption">{categories.length} categoria(s) cadastrada(s)</span>
          </div>

          <div className="kpi-item">
            <span className="kpi-label">Valor em Estoque</span>
            <span className="kpi-value">{formatCurrency(metrics.totalValuation)}</span>
            <span className="kpi-caption">{metrics.totalUnits} unidades físicas totais</span>
          </div>

          <div className="kpi-item">
            <span className="kpi-label">Atenção de Reposição</span>
            <span className={`kpi-value ${metrics.lowStockCount > 0 ? 'warning' : ''}`}>
              {metrics.lowStockCount}
            </span>
            <span className="kpi-caption">itens com saldo abaixo de 10 un.</span>
          </div>

          <div className="kpi-item">
            <span className="kpi-label">Livro-Razão</span>
            <span className="kpi-value">{metrics.totalMovements}</span>
            <span className="kpi-caption">movimentações auditáveis (IN / OUT)</span>
          </div>
        </section>

        <nav className="nav-bar" aria-label="Seções do Painel">
          <div className="tab-list" role="tablist">
            <button
              id="tab-products"
              type="button"
              role="tab"
              aria-selected={activeTab === 'products'}
              className={`tab-btn ${activeTab === 'products' ? 'active' : ''}`}
              onClick={() => setActiveTab('products')}
            >
              Produtos &amp; Estoque
              <span className="tab-count">{products.length}</span>
            </button>

            <button
              id="tab-movements"
              type="button"
              role="tab"
              aria-selected={activeTab === 'movements'}
              className={`tab-btn ${activeTab === 'movements' ? 'active' : ''}`}
              onClick={() => setActiveTab('movements')}
            >
              Movimentações
              <span className="tab-count">{movements.length}</span>
            </button>

            <button
              id="tab-categories"
              type="button"
              role="tab"
              aria-selected={activeTab === 'categories'}
              className={`tab-btn ${activeTab === 'categories' ? 'active' : ''}`}
              onClick={() => setActiveTab('categories')}
            >
              Categorias
              <span className="tab-count">{categories.length}</span>
            </button>
          </div>
        </nav>

        {activeTab === 'products' && (
          <ProductsView
            products={products}
            categories={categories}
            onRefresh={refreshWorkspace}
            onNotify={notify}
          />
        )}

        {activeTab === 'movements' && (
          <MovementsView
            movements={movements}
            products={products}
            onRefresh={refreshWorkspace}
            onNotify={notify}
          />
        )}

        {activeTab === 'categories' && (
          <CategoriesView
            categories={categories}
            products={products}
            onRefresh={refreshWorkspace}
            onNotify={notify}
          />
        )}
      </main>

      <footer className="app-footer">
        <span>Inventory Management System — FastAPI + PostgreSQL + React</span>
        <span>Regras ativas: Soft Delete &bull; Lock Pessimista (FOR UPDATE) &bull; Ledger Imutável</span>
      </footer>

      {toasts.length > 0 && (
        <div className="toast-stack" role="status" aria-live="polite">
          {toasts.map((toast) => (
            <div key={toast.id} className={`toast ${toast.type === 'error' ? 'error' : ''}`}>
              <span>{toast.message}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
