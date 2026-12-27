import { useDeferredValue, useMemo, useState } from 'react'
import { ROTULO_STATUS_ESTOQUE, classificarEstoque, formatarMoeda, formatarNumero } from '../lib/format'
import type { AlertaEstoque, Produto, StatusEstoque } from '../types'
import {
  IconAlertTriangle,
  IconBox,
  IconLayers,
  IconPencil,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconSwap,
  IconTrash,
  IconWallet,
} from './Icons'

interface ProductsPanelProps {
  produtos: Produto[]
  alertas: AlertaEstoque[]
  carregando: boolean
  erro: string | null
  onRecarregar: () => void
  onNovo: () => void
  onEditar: (produto: Produto) => void
  onExcluir: (produto: Produto) => void
  onMovimentar: (produtoId: string) => void
}

type StatusFiltro = 'todos' | StatusEstoque

function normalizarTexto(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function badgeStatus(status: StatusEstoque): string {
  if (status === 'sem-estoque') return 'badge badge-danger'
  if (status === 'baixo') return 'badge badge-warning'
  return 'badge badge-success'
}

export default function ProductsPanel({
  produtos,
  alertas,
  carregando,
  erro,
  onRecarregar,
  onNovo,
  onEditar,
  onExcluir,
  onMovimentar,
}: ProductsPanelProps) {
  const [busca, setBusca] = useState('')
  const [categoriaFiltro, setCategoriaFiltro] = useState('Todas')
  const [statusFiltro, setStatusFiltro] = useState<StatusFiltro>('todos')
  const buscaAdiada = useDeferredValue(busca)

  const categorias = useMemo(() => {
    const vistas = new Set<string>()
    produtos.forEach((produto) => {
      if (produto.categoria) vistas.add(produto.categoria)
    })
    return Array.from(vistas).sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [produtos])

  const filtrados = useMemo(() => {
    const termo = normalizarTexto(buscaAdiada)
    return produtos
      .filter((produto) => {
        if (categoriaFiltro !== 'Todas' && produto.categoria !== categoriaFiltro) return false
        if (statusFiltro !== 'todos' && classificarEstoque(produto) !== statusFiltro) return false
        if (!termo) return true
        return normalizarTexto(`${produto.nome} ${produto.sku} ${produto.categoria} ${produto.descricao}`).includes(
          termo,
        )
      })
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  }, [produtos, buscaAdiada, categoriaFiltro, statusFiltro])

  const temFiltros = busca.trim() !== '' || categoriaFiltro !== 'Todas' || statusFiltro !== 'todos'

  function limparFiltros() {
    setBusca('')
    setCategoriaFiltro('Todas')
    setStatusFiltro('todos')
  }

  if (carregando) {
    return (
      <div aria-busy="true" aria-label="Carregando produtos">
        <div className="stat-grid">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="card stat-card">
              <div className="stat-head">
                <div className="skeleton" style={{ height: 14, width: '55%' }} />
                <div className="skeleton" style={{ height: 38, width: 38, borderRadius: 12 }} />
              </div>
              <div className="skeleton" style={{ height: 28, width: '45%' }} />
              <div className="skeleton" style={{ height: 12, width: '70%' }} />
            </div>
          ))}
        </div>
        <div className="card panel">
          <div className="panel-header bordered">
            <div className="skeleton" style={{ height: 20, width: 160 }} />
            <div className="skeleton" style={{ height: 36, width: 220, borderRadius: 12 }} />
          </div>
          <div style={{ padding: '16px 22px' }}>
            {[0, 1, 2, 3, 4, 5].map((linha) => (
              <div
                key={linha}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 16,
                  padding: '14px 0',
                  borderBottom: linha < 5 ? '1px solid #eef2f7' : 'none',
                }}
              >
                <div style={{ flex: 2 }}>
                  <div className="skeleton" style={{ height: 15, width: '65%' }} />
                  <div className="skeleton" style={{ height: 11, width: '40%', marginTop: 8 }} />
                </div>
                <div className="skeleton" style={{ height: 22, width: 86, borderRadius: 99 }} />
                <div className="skeleton" style={{ height: 15, width: 76 }} />
                <div className="skeleton" style={{ height: 30, width: 110 }} />
                <div className="skeleton" style={{ height: 26, width: 96, borderRadius: 99 }} />
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (erro && produtos.length === 0) {
    return (
      <div className="card">
        <div className="state-box" role="alert">
          <span className="state-icon danger">
            <IconAlertTriangle width={26} height={26} />
          </span>
          <h2 className="state-title">Não foi possível carregar o estoque</h2>
          <p className="state-text">{erro}</p>
          <div className="state-actions">
            <button type="button" className="btn btn-primary" onClick={onRecarregar}>
              <IconRefresh width={16} height={16} />
              Tentar novamente
            </button>
          </div>
        </div>
      </div>
    )
  }

  const totalProdutos = produtos.length
  const totalUnidades = produtos.reduce((soma, produto) => soma + produto.quantidade, 0)
  const valorEstoque = produtos.reduce((soma, produto) => soma + produto.preco * produto.quantidade, 0)
  const totalAlertas = alertas.length

  return (
    <>
      {erro ? (
        <div className="alert-banner warning" role="alert" style={{ marginBottom: 20 }}>
          <IconAlertTriangle width={18} height={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <span style={{ flex: 1 }}>{erro}</span>
          <button type="button" className="link-button" onClick={onRecarregar}>
            Tentar novamente
          </button>
        </div>
      ) : null}

      <section className="stat-grid" aria-label="Indicadores do estoque">
        <article className="card stat-card">
          <div className="stat-head">
            <span className="stat-label">Produtos cadastrados</span>
            <span className="stat-icon teal">
              <IconBox width={20} height={20} />
            </span>
          </div>
          <strong className="stat-value">{formatarNumero(totalProdutos)}</strong>
          <span className="stat-hint">
            <strong>{categorias.length}</strong> {categorias.length === 1 ? 'categoria ativa' : 'categorias ativas'}
          </span>
        </article>

        <article className="card stat-card">
          <div className="stat-head">
            <span className="stat-label">Valor em estoque</span>
            <span className="stat-icon blue">
              <IconWallet width={20} height={20} />
            </span>
          </div>
          <strong className="stat-value">{formatarMoeda(valorEstoque)}</strong>
          <span className="stat-hint">Preço de venda × unidades disponíveis</span>
        </article>

        <article className="card stat-card">
          <div className="stat-head">
            <span className="stat-label">Unidades em estoque</span>
            <span className="stat-icon teal">
              <IconLayers width={20} height={20} />
            </span>
          </div>
          <strong className="stat-value">{formatarNumero(totalUnidades)}</strong>
          <span className="stat-hint">Somatório de todos os produtos</span>
        </article>

        <article className="card stat-card">
          <div className="stat-head">
            <span className="stat-label">Alertas de estoque</span>
            <span className={`stat-icon ${totalAlertas > 0 ? 'rose' : 'teal'}`}>
              <IconAlertTriangle width={20} height={20} />
            </span>
          </div>
          <strong className="stat-value">{formatarNumero(totalAlertas)}</strong>
          <span className="stat-hint">
            {totalAlertas > 0 ? 'Produtos precisam de reposição' : 'Todos os níveis estão saudáveis'}
          </span>
        </article>
      </section>

      <section className="card panel" aria-labelledby="titulo-lista-produtos">
        <div className="panel-header bordered">
          <h2 id="titulo-lista-produtos" className="panel-title">
            Produtos
            <span className="panel-count">{produtos.length}</span>
          </h2>
          <button type="button" className="btn btn-primary btn-sm" onClick={onNovo}>
            <IconPlus width={16} height={16} />
            Novo produto
          </button>
        </div>

        {produtos.length === 0 ? (
          <div className="state-box">
            <span className="state-icon">
              <IconBox width={26} height={26} />
            </span>
            <h3 className="state-title">Nenhum produto cadastrado</h3>
            <p className="state-text">
              Comece cadastrando seu primeiro produto para acompanhar entradas, saídas e alertas de estoque mínimo.
            </p>
            <div className="state-actions">
              <button type="button" className="btn btn-primary" onClick={onNovo}>
                <IconPlus width={16} height={16} />
                Cadastrar primeiro produto
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="toolbar">
              <div className="search-field">
                <label htmlFor="busca-produtos" className="sr-only">
                  Buscar produtos
                </label>
                <IconSearch width={17} height={17} className="field-icon" />
                <input
                  id="busca-produtos"
                  type="search"
                  className="input"
                  value={busca}
                  onChange={(evento) => setBusca(evento.target.value)}
                  placeholder="Buscar por nome, SKU ou descrição..."
                  autoComplete="off"
                />
              </div>

              <label htmlFor="filtro-categoria" className="sr-only">
                Filtrar por categoria
              </label>
              <select
                id="filtro-categoria"
                className="select"
                value={categoriaFiltro}
                onChange={(evento) => setCategoriaFiltro(evento.target.value)}
              >
                <option value="Todas">Todas as categorias</option>
                {categorias.map((categoria) => (
                  <option key={categoria} value={categoria}>
                    {categoria}
                  </option>
                ))}
              </select>

              <label htmlFor="filtro-status" className="sr-only">
                Filtrar por status do estoque
              </label>
              <select
                id="filtro-status"
                className="select"
                value={statusFiltro}
                onChange={(evento) => setStatusFiltro(evento.target.value as StatusFiltro)}
              >
                <option value="todos">Todos os status</option>
                <option value="ok">Em estoque</option>
                <option value="baixo">Estoque baixo</option>
                <option value="sem-estoque">Sem estoque</option>
              </select>

              {temFiltros ? (
                <button type="button" className="btn btn-ghost btn-sm" onClick={limparFiltros}>
                  Limpar filtros
                </button>
              ) : null}
            </div>

            <div className="filter-summary" aria-live="polite">
              <span>
                Mostrando <strong>{filtrados.length}</strong> de <strong>{produtos.length}</strong>{' '}
                {produtos.length === 1 ? 'produto' : 'produtos'}
              </span>
              {temFiltros ? (
                <button type="button" className="link-button" onClick={limparFiltros}>
                  Limpar filtros
                </button>
              ) : null}
            </div>

            {filtrados.length === 0 ? (
              <div className="state-box" style={{ paddingTop: 24 }}>
                <span className="state-icon">
                  <IconSearch width={24} height={24} />
                </span>
                <h3 className="state-title">Nenhum produto encontrado</h3>
                <p className="state-text">
                  Nenhum produto corresponde aos filtros atuais. Ajuste a busca ou limpe os filtros para ver todos os
                  itens.
                </p>
                <div className="state-actions">
                  <button type="button" className="btn btn-secondary" onClick={limparFiltros}>
                    Limpar filtros
                  </button>
                </div>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <caption className="sr-only">Produtos cadastrados no estoque</caption>
                  <thead>
                    <tr>
                      <th scope="col">Produto</th>
                      <th scope="col">Categoria</th>
                      <th scope="col" className="text-right">
                        Preço
                      </th>
                      <th scope="col">Estoque</th>
                      <th scope="col">Status</th>
                      <th scope="col" className="text-right">
                        Ações
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtrados.map((produto) => {
                      const status = classificarEstoque(produto)
                      const percentual =
                        status === 'sem-estoque'
                          ? 100
                          : produto.estoqueMinimo > 0
                            ? Math.min(100, Math.round((produto.quantidade / produto.estoqueMinimo) * 100))
                            : 100
                      const classeBarra = status === 'sem-estoque' ? 'empty' : status === 'baixo' ? 'low' : 'ok'

                      return (
                        <tr key={produto.id}>
                          <td>
                            <div className="cell-title">{produto.nome}</div>
                            <div
                              className="cell-sub"
                              style={{ maxWidth: 380, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                              title={produto.descricao || undefined}
                            >
                              <span className="cell-mono">{produto.sku || 'Sem SKU'}</span>
                              {produto.descricao ? ` · ${produto.descricao}` : ''}
                            </div>
                          </td>
                          <td>
                            <span className="badge badge-neutral">{produto.categoria || 'Sem categoria'}</span>
                          </td>
                          <td className="text-right num">{formatarMoeda(produto.preco)}</td>
                          <td className="stock-cell">
                            <div className="stock-line">
                              <span className="stock-qty">{formatarNumero(produto.quantidade)} un.</span>
                              <span className="stock-min">/ mín. {formatarNumero(produto.estoqueMinimo)}</span>
                            </div>
                            <div
                              className={`stock-bar ${classeBarra}`}
                              role="img"
                              aria-label={`Estoque ${produto.quantidade} de mínimo ${produto.estoqueMinimo}`}
                            >
                              <span style={{ width: `${percentual}%` }} />
                            </div>
                          </td>
                          <td>
                            <span className={badgeStatus(status)}>
                              <span className="dot" />
                              {ROTULO_STATUS_ESTOQUE[status]}
                            </span>
                          </td>
                          <td>
                            <div className="row-actions">
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => onMovimentar(produto.id)}
                                aria-label={`Registrar movimentação para ${produto.nome}`}
                              >
                                <IconSwap width={15} height={15} />
                                Movimentar
                              </button>
                              <button
                                type="button"
                                className="icon-btn"
                                onClick={() => onEditar(produto)}
                                aria-label={`Editar ${produto.nome}`}
                                title="Editar produto"
                              >
                                <IconPencil width={17} height={17} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn danger"
                                onClick={() => onExcluir(produto)}
                                aria-label={`Excluir ${produto.nome}`}
                                title="Excluir produto"
                              >
                                <IconTrash width={17} height={17} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
    </>
  )
}
