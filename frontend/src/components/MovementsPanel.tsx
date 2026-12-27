import { useDeferredValue, useMemo, useState } from 'react'
import { formatarDataHora, formatarNumero, parseData } from '../lib/format'
import type { Movimentacao } from '../types'
import {
  IconAlertTriangle,
  IconArrowDownLeft,
  IconArrowUpRight,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconSwap,
} from './Icons'

interface MovementsPanelProps {
  movimentacoes: Movimentacao[]
  carregando: boolean
  erro: string | null
  onRecarregar: () => void
  onNovaMovimentacao: () => void
}

type TipoFiltro = 'todos' | 'entrada' | 'saida'
type PeriodoFiltro = 'todos' | 'hoje' | '7d' | '30d'

function normalizarTexto(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function inicioDoDia(agora: number): number {
  const data = new Date(agora)
  data.setHours(0, 0, 0, 0)
  return data.getTime()
}

export default function MovementsPanel({
  movimentacoes,
  carregando,
  erro,
  onRecarregar,
  onNovaMovimentacao,
}: MovementsPanelProps) {
  const [busca, setBusca] = useState('')
  const [tipoFiltro, setTipoFiltro] = useState<TipoFiltro>('todos')
  const [periodo, setPeriodo] = useState<PeriodoFiltro>('todos')
  const buscaAdiada = useDeferredValue(busca)

  const filtradas = useMemo(() => {
    const termo = normalizarTexto(buscaAdiada)
    const agora = Date.now()
    let limite: number | null = null
    if (periodo === 'hoje') limite = inicioDoDia(agora)
    if (periodo === '7d') limite = agora - 7 * 24 * 60 * 60 * 1000
    if (periodo === '30d') limite = agora - 30 * 24 * 60 * 60 * 1000

    return movimentacoes
      .filter((movimentacao) => {
        if (tipoFiltro !== 'todos' && movimentacao.tipo !== tipoFiltro) return false
        if (limite !== null) {
          const data = parseData(movimentacao.data)
          if (!data || data.getTime() < limite) return false
        }
        if (!termo) return true
        return normalizarTexto(
          `${movimentacao.produtoNome} ${movimentacao.motivo} ${movimentacao.tipo} ${movimentacao.produtoId}`,
        ).includes(termo)
      })
      .sort((a, b) => {
        const dataA = parseData(a.data)?.getTime() ?? 0
        const dataB = parseData(b.data)?.getTime() ?? 0
        return dataB - dataA
      })
  }, [movimentacoes, buscaAdiada, tipoFiltro, periodo])

  const temFiltros = busca.trim() !== '' || tipoFiltro !== 'todos' || periodo !== 'todos'

  function limparFiltros() {
    setBusca('')
    setTipoFiltro('todos')
    setPeriodo('todos')
  }

  if (carregando) {
    return (
      <div className="card panel" aria-busy="true" aria-label="Carregando movimentações">
        <div className="panel-header bordered">
          <div className="skeleton" style={{ height: 20, width: 220 }} />
          <div className="skeleton" style={{ height: 36, width: 210, borderRadius: 12 }} />
        </div>
        <div style={{ padding: '16px 22px' }}>
          {[0, 1, 2, 3, 4, 5, 6].map((linha) => (
            <div
              key={linha}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                padding: '14px 0',
                borderBottom: linha < 6 ? '1px solid #eef2f7' : 'none',
              }}
            >
              <div className="skeleton" style={{ height: 14, width: 120 }} />
              <div className="skeleton" style={{ height: 15, width: '30%' }} />
              <div className="skeleton" style={{ height: 22, width: 80, borderRadius: 99 }} />
              <div className="skeleton" style={{ height: 15, width: 56 }} />
              <div className="skeleton" style={{ height: 15, width: '20%' }} />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (erro && movimentacoes.length === 0) {
    return (
      <div className="card">
        <div className="state-box" role="alert">
          <span className="state-icon danger">
            <IconAlertTriangle width={26} height={26} />
          </span>
          <h2 className="state-title">Não foi possível carregar as movimentações</h2>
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

  const totalEntradas = movimentacoes
    .filter((item) => item.tipo === 'entrada')
    .reduce((soma, item) => soma + item.quantidade, 0)
  const totalSaidas = movimentacoes
    .filter((item) => item.tipo === 'saida')
    .reduce((soma, item) => soma + item.quantidade, 0)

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

      <section className="stat-grid stat-grid-3" aria-label="Resumo das movimentações">
        <article className="card stat-card">
          <div className="stat-head">
            <span className="stat-label">Movimentações registradas</span>
            <span className="stat-icon teal">
              <IconSwap width={20} height={20} />
            </span>
          </div>
          <strong className="stat-value">{formatarNumero(movimentacoes.length)}</strong>
          <span className="stat-hint">Entradas e saídas no histórico</span>
        </article>
        <article className="card stat-card">
          <div className="stat-head">
            <span className="stat-label">Unidades em entradas</span>
            <span className="stat-icon blue">
              <IconArrowDownLeft width={20} height={20} />
            </span>
          </div>
          <strong className="stat-value" style={{ color: '#047857' }}>
            +{formatarNumero(totalEntradas)}
          </strong>
          <span className="stat-hint">Reposições e devoluções</span>
        </article>
        <article className="card stat-card">
          <div className="stat-head">
            <span className="stat-label">Unidades em saídas</span>
            <span className="stat-icon rose">
              <IconArrowUpRight width={20} height={20} />
            </span>
          </div>
          <strong className="stat-value" style={{ color: '#be123c' }}>
            −{formatarNumero(totalSaidas)}
          </strong>
          <span className="stat-hint">Vendas, perdas e uso interno</span>
        </article>
      </section>

      <section className="card panel" aria-labelledby="titulo-lista-movimentacoes">
        <div className="panel-header bordered">
          <h2 id="titulo-lista-movimentacoes" className="panel-title">
            Histórico de movimentações
            <span className="panel-count">{movimentacoes.length}</span>
          </h2>
          <button type="button" className="btn btn-primary btn-sm" onClick={onNovaMovimentacao}>
            <IconPlus width={16} height={16} />
            Registrar movimentação
          </button>
        </div>

        {movimentacoes.length === 0 ? (
          <div className="state-box">
            <span className="state-icon">
              <IconSwap width={26} height={26} />
            </span>
            <h3 className="state-title">Nenhuma movimentação registrada</h3>
            <p className="state-text">
              Entradas e saídas de estoque aparecem aqui em ordem cronológica, com produto, quantidade, motivo e saldo
              após a operação.
            </p>
            <div className="state-actions">
              <button type="button" className="btn btn-primary" onClick={onNovaMovimentacao}>
                <IconPlus width={16} height={16} />
                Registrar primeira movimentação
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="toolbar">
              <div className="search-field">
                <label htmlFor="busca-movimentacoes" className="sr-only">
                  Buscar movimentações
                </label>
                <IconSearch width={17} height={17} className="field-icon" />
                <input
                  id="busca-movimentacoes"
                  type="search"
                  className="input"
                  value={busca}
                  onChange={(evento) => setBusca(evento.target.value)}
                  placeholder="Buscar por produto ou motivo..."
                  autoComplete="off"
                />
              </div>

              <label htmlFor="filtro-tipo-movimentacao" className="sr-only">
                Filtrar por tipo
              </label>
              <select
                id="filtro-tipo-movimentacao"
                className="select"
                value={tipoFiltro}
                onChange={(evento) => setTipoFiltro(evento.target.value as TipoFiltro)}
              >
                <option value="todos">Entradas e saídas</option>
                <option value="entrada">Somente entradas</option>
                <option value="saida">Somente saídas</option>
              </select>

              <label htmlFor="filtro-periodo" className="sr-only">
                Filtrar por período
              </label>
              <select
                id="filtro-periodo"
                className="select"
                value={periodo}
                onChange={(evento) => setPeriodo(evento.target.value as PeriodoFiltro)}
              >
                <option value="todos">Todo o período</option>
                <option value="hoje">Hoje</option>
                <option value="7d">Últimos 7 dias</option>
                <option value="30d">Últimos 30 dias</option>
              </select>

              {temFiltros ? (
                <button type="button" className="btn btn-ghost btn-sm" onClick={limparFiltros}>
                  Limpar filtros
                </button>
              ) : null}
            </div>

            <div className="filter-summary" aria-live="polite">
              <span>
                Mostrando <strong>{filtradas.length}</strong> de <strong>{movimentacoes.length}</strong>{' '}
                {movimentacoes.length === 1 ? 'movimentação' : 'movimentações'}
              </span>
            </div>

            {filtradas.length === 0 ? (
              <div className="state-box" style={{ paddingTop: 24 }}>
                <span className="state-icon">
                  <IconSearch width={24} height={24} />
                </span>
                <h3 className="state-title">Nenhuma movimentação encontrada</h3>
                <p className="state-text">
                  Nenhum registro corresponde aos filtros atuais. Ajuste a busca, o tipo ou o período.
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
                  <caption className="sr-only">Histórico de movimentações de estoque</caption>
                  <thead>
                    <tr>
                      <th scope="col">Data / hora</th>
                      <th scope="col">Produto</th>
                      <th scope="col">Tipo</th>
                      <th scope="col" className="text-right">
                        Quantidade
                      </th>
                      <th scope="col">Motivo</th>
                      <th scope="col" className="text-right">
                        Estoque após
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtradas.map((movimentacao) => {
                      const entrada = movimentacao.tipo === 'entrada'
                      return (
                        <tr key={movimentacao.id}>
                          <td className="num" style={{ whiteSpace: 'nowrap' }}>
                            {formatarDataHora(movimentacao.data)}
                          </td>
                          <td>
                            <div className="cell-title">{movimentacao.produtoNome}</div>
                            {movimentacao.produtoId ? (
                              <div className="cell-sub">
                                <span className="cell-mono">#{movimentacao.produtoId}</span>
                              </div>
                            ) : null}
                          </td>
                          <td>
                            <span className={`movement-type-chip ${entrada ? 'entrada' : 'saida'}`}>
                              {entrada ? (
                                <IconArrowDownLeft width={15} height={15} />
                              ) : (
                                <IconArrowUpRight width={15} height={15} />
                              )}
                              {entrada ? 'Entrada' : 'Saída'}
                            </span>
                          </td>
                          <td className="text-right num" style={{ fontWeight: 750, color: entrada ? '#047857' : '#be123c', whiteSpace: 'nowrap' }}>
                            {entrada ? '+' : '−'}
                            {formatarNumero(movimentacao.quantidade)} un.
                          </td>
                          <td>{movimentacao.motivo}</td>
                          <td className="text-right num" style={{ whiteSpace: 'nowrap' }}>
                            {typeof movimentacao.estoqueApos === 'number'
                              ? `${formatarNumero(movimentacao.estoqueApos)} un.`
                              : '—'}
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
