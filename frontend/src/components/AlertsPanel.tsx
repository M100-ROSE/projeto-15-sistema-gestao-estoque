import { formatarNumero } from '../lib/format'
import type { AlertaEstoque } from '../types'
import {
  IconAlertTriangle,
  IconArrowDownLeft,
  IconCheckCircle,
  IconRefresh,
} from './Icons'

interface AlertsPanelProps {
  alertas: AlertaEstoque[]
  carregando: boolean
  erro: string | null
  onRecarregar: () => void
  onRepor: (produtoId: string) => void
}

export default function AlertsPanel({ alertas, carregando, erro, onRecarregar, onRepor }: AlertsPanelProps) {
  if (carregando) {
    return (
      <div aria-busy="true" aria-label="Carregando alertas de estoque">
        <div className="card" style={{ marginBottom: 20, padding: 18 }}>
          <div className="skeleton" style={{ height: 16, width: '55%' }} />
        </div>
        <div className="card panel">
          <div className="panel-header bordered">
            <div className="skeleton" style={{ height: 20, width: 230 }} />
          </div>
          <div className="alerts-list">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="alert-card">
                <div className="skeleton" style={{ height: 17, width: '65%' }} />
                <div className="skeleton" style={{ height: 12, width: '40%' }} />
                <div className="skeleton" style={{ height: 36, width: '55%' }} />
                <div className="skeleton" style={{ height: 8, width: '100%', borderRadius: 99 }} />
                <div className="skeleton" style={{ height: 32, width: 150, borderRadius: 10 }} />
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (erro) {
    return (
      <div className="card">
        <div className="state-box" role="alert">
          <span className="state-icon danger">
            <IconAlertTriangle width={26} height={26} />
          </span>
          <h2 className="state-title">Não foi possível carregar os alertas</h2>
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

  const semEstoque = alertas.filter((alerta) => alerta.quantidadeAtual <= 0).length

  return (
    <>
      {alertas.length > 0 ? (
        <div className="alert-banner warning" role="status" style={{ marginBottom: 20 }}>
          <IconAlertTriangle width={19} height={19} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>
            <strong>
              {alertas.length} {alertas.length === 1 ? 'produto precisa' : 'produtos precisam'} de reposição.
            </strong>{' '}
            {semEstoque > 0
              ? `${semEstoque} ${semEstoque === 1 ? 'está sem estoque' : 'estão sem estoque'} e ${alertas.length - semEstoque} ${alertas.length - semEstoque === 1 ? 'opera' : 'operam'} abaixo ou no limite mínimo.`
              : 'Todos estão com quantidade igual ou abaixo do estoque mínimo definido.'}
          </span>
        </div>
      ) : null}

      <section className="card panel" aria-labelledby="titulo-alertas-estoque">
        <div className="panel-header bordered">
          <h2 id="titulo-alertas-estoque" className="panel-title">
            Alertas de estoque mínimo
            <span className="panel-count">{alertas.length}</span>
          </h2>
          <p className="panel-note">Produtos com quantidade igual ou inferior ao estoque mínimo.</p>
        </div>

        {alertas.length === 0 ? (
          <div className="state-box">
            <span className="state-icon success">
              <IconCheckCircle width={28} height={28} />
            </span>
            <h3 className="state-title">Tudo em ordem com o estoque</h3>
            <p className="state-text">
              Nenhum produto está abaixo ou no limite mínimo de estoque. Quando as quantidades caírem, os alertas
              aparecem automaticamente aqui.
            </p>
          </div>
        ) : (
          <div className="alerts-list">
            {alertas.map((alerta) => {
              const critico = alerta.quantidadeAtual <= 0
              const percentual =
                alerta.estoqueMinimo > 0
                  ? critico
                    ? 100
                    : Math.min(100, Math.round((alerta.quantidadeAtual / alerta.estoqueMinimo) * 100))
                  : 100
              const sugestao = alerta.sugestao || Math.max(alerta.estoqueMinimo * 2 - alerta.quantidadeAtual, 1)

              return (
                <article key={`${alerta.produtoId}-${alerta.produtoNome}`} className={`alert-card${critico ? ' critical' : ''}`}>
                  <div className="alert-top">
                    <div>
                      <h3 className="alert-name">{alerta.produtoNome}</h3>
                      <p className="alert-meta">
                        {alerta.sku ? `SKU ${alerta.sku}` : 'SKU não informado'}
                        {alerta.categoria ? ` · ${alerta.categoria}` : ''}
                      </p>
                    </div>
                    <span className={critico ? 'badge badge-danger' : 'badge badge-warning'}>
                      <span className="dot" />
                      {critico ? 'Sem estoque' : 'Estoque baixo'}
                    </span>
                  </div>

                  <div className="alert-numbers">
                    <div className="alert-number current">
                      <span>Estoque atual</span>
                      <strong>{formatarNumero(alerta.quantidadeAtual)} un.</strong>
                    </div>
                    <div className="alert-number">
                      <span>Estoque mínimo</span>
                      <strong>{formatarNumero(alerta.estoqueMinimo)} un.</strong>
                    </div>
                  </div>

                  <div
                    className={`stock-bar ${critico ? 'empty' : 'low'}`}
                    role="img"
                    aria-label={`Estoque atual ${alerta.quantidadeAtual} de mínimo ${alerta.estoqueMinimo}`}
                  >
                    <span style={{ width: `${percentual}%` }} />
                  </div>

                  <div className="summary-box">
                    <span>
                      Sugestão de reposição: <strong>{formatarNumero(sugestao)} un.</strong>
                    </span>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onRepor(alerta.produtoId)}
                      aria-label={`Registrar entrada para ${alerta.produtoNome}`}
                    >
                      <IconArrowDownLeft width={15} height={15} />
                      Registrar entrada
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </>
  )
}
