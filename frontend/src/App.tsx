import { useEffect, useState } from 'react'
import AlertsPanel from './components/AlertsPanel'
import ConfirmDialog from './components/ConfirmDialog'
import {
  IconAlertTriangle,
  IconBox,
  IconCheckCircle,
  IconLayers,
  IconPlus,
  IconRefresh,
  IconSwap,
  IconX,
} from './components/Icons'
import MockBanner from './components/MockBanner'
import MovementModal from './components/MovementModal'
import MovementsPanel from './components/MovementsPanel'
import ProductModal from './components/ProductModal'
import ProductsPanel from './components/ProductsPanel'
import { useEstoque } from './hooks/useEstoque'
import { API_URL } from './lib/api'
import type { MovimentacaoPayload, Produto, ProdutoPayload, TipoMovimentacao } from './types'

type Visao = 'produtos' | 'movimentacoes' | 'alertas'

interface ItemNav {
  id: Visao
  rotulo: string
  Icone: typeof IconBox
}

const ITENS_NAV: ItemNav[] = [
  { id: 'produtos', rotulo: 'Produtos', Icone: IconBox },
  { id: 'movimentacoes', rotulo: 'Movimentações', Icone: IconSwap },
  { id: 'alertas', rotulo: 'Alertas', Icone: IconAlertTriangle },
]

interface Toast {
  id: number
  tipo: 'success' | 'error'
  mensagem: string
}

function lerVisaoDoHash(): Visao {
  if (typeof window === 'undefined') return 'produtos'
  const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0]
  if (hash === 'movimentacoes' || hash === 'alertas' || hash === 'produtos') return hash
  return 'produtos'
}

export default function App() {
  const [visao, setVisao] = useState<Visao>(() => lerVisaoDoHash())
  const [produtoModal, setProdutoModal] = useState<{ aberto: boolean; produto: Produto | null }>({
    aberto: false,
    produto: null,
  })
  const [movimentoModal, setMovimentoModal] = useState<{
    aberto: boolean
    produtoId: string | null
    tipo: TipoMovimentacao
  }>({ aberto: false, produtoId: null, tipo: 'entrada' })
  const [paraExcluir, setParaExcluir] = useState<Produto | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)

  const {
    produtos,
    movimentacoes,
    alertas,
    categorias,
    carregando,
    erro,
    recarregar,
    criar,
    atualizar,
    excluir,
    movimentar,
  } = useEstoque()

  useEffect(() => {
    function aoMudarHash() {
      setVisao(lerVisaoDoHash())
    }
    window.addEventListener('hashchange', aoMudarHash)
    return () => window.removeEventListener('hashchange', aoMudarHash)
  }, [])

  useEffect(() => {
    if (!toast) return
    const temporizador = window.setTimeout(() => setToast(null), 4200)
    return () => window.clearTimeout(temporizador)
  }, [toast])

  function navegar(novaVisao: Visao) {
    if (novaVisao === visao) return
    window.location.hash = `/${novaVisao}`
    setVisao(novaVisao)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function mostrarToast(tipo: Toast['tipo'], mensagem: string) {
    setToast({ id: Date.now(), tipo, mensagem })
  }

  function abrirNovoProduto() {
    setProdutoModal({ aberto: true, produto: null })
  }

  function abrirEdicao(produto: Produto) {
    setProdutoModal({ aberto: true, produto })
  }

  function fecharProdutoModal() {
    setProdutoModal((atual) => ({ ...atual, aberto: false }))
  }

  function abrirMovimentacao(produtoId: string | null = null, tipo: TipoMovimentacao = 'entrada') {
    setMovimentoModal({ aberto: true, produtoId, tipo })
  }

  function fecharMovimentacao() {
    setMovimentoModal((atual) => ({ ...atual, aberto: false }))
  }

  async function salvarProduto(payload: ProdutoPayload, id: string | null) {
    if (id) {
      await atualizar(id, payload)
      mostrarToast('success', `Produto "${payload.nome}" atualizado com sucesso.`)
    } else {
      await criar(payload)
      mostrarToast('success', `Produto "${payload.nome}" cadastrado com sucesso.`)
    }
  }

  async function salvarMovimentacao(produtoId: string, payload: MovimentacaoPayload) {
    const movimentacao = await movimentar(produtoId, payload)
    const rotulo = payload.tipo === 'entrada' ? 'Entrada' : 'Saída'
    mostrarToast(
      'success',
      `${rotulo} de ${payload.quantidade} unidade(s) registrada para "${movimentacao.produtoNome}".`,
    )
  }

  async function confirmarExclusao() {
    if (!paraExcluir) return
    const nome = paraExcluir.nome
    await excluir(paraExcluir.id)
    mostrarToast('success', `Produto "${nome}" excluído do estoque.`)
  }

  const contagemPorVisao: Record<Visao, number> = {
    produtos: produtos.length,
    movimentacoes: movimentacoes.length,
    alertas: alertas.length,
  }

  const cabecalho: Record<Visao, { eyebrow: string; titulo: string; subtitulo: string }> = {
    produtos: {
      eyebrow: 'Visão geral',
      titulo: 'Painel de estoque',
      subtitulo:
        'Acompanhe produtos, níveis de estoque e alertas de reposição. Registre movimentações para manter o saldo sempre atualizado.',
    },
    movimentacoes: {
      eyebrow: 'Fluxo de estoque',
      titulo: 'Movimentações',
      subtitulo:
        'Registre entradas e saídas com motivo e consulte o histórico completo, com o saldo de cada produto após a operação.',
    },
    alertas: {
      eyebrow: 'Reposição',
      titulo: 'Alertas de estoque mínimo',
      subtitulo:
        'Produtos com quantidade igual ou abaixo do estoque mínimo definido. Registre uma entrada diretamente pelo alerta.',
    },
  }

  return (
    <div className="app-shell">
      <a href="#conteudo" className="skip-link">
        Pular para o conteúdo
      </a>

      <aside className="sidebar" aria-label="Navegação lateral">
        <div className="sidebar-brand">
          <span className="brand-mark">
            <IconBox width={23} height={23} />
          </span>
          <div>
            <span className="brand-name">StockFlow</span>
            <span className="brand-sub">Gestão de estoque</span>
          </div>
        </div>

        <p className="sidebar-label">Menu</p>
        <nav aria-label="Navegação principal">
          <ul className="nav-list">
            {ITENS_NAV.map((item) => {
              const ativo = visao === item.id
              const Icone = item.Icone
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`nav-item${ativo ? ' active' : ''}`}
                    onClick={() => navegar(item.id)}
                    aria-current={ativo ? 'page' : undefined}
                  >
                    <Icone width={19} height={19} className="nav-icon" />
                    <span>{item.rotulo}</span>
                    <span className={`nav-count${item.id === 'alertas' && contagemPorVisao.alertas > 0 ? ' alert' : ''}`}>
                      {contagemPorVisao[item.id]}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="sidebar-footer">
          <span>API configurada em</span>
          <code>{API_URL}</code>
        </div>
      </aside>

      <div className="main-area">
        <div className="mobile-top">
          <div className="mobile-top-row">
            <div className="mobile-brand">
              <span className="brand-mark">
                <IconBox width={20} height={20} />
              </span>
              <div>
                <span className="brand-name">StockFlow</span>
                <span className="brand-sub">Gestão de estoque</span>
              </div>
            </div>
            {visao === 'produtos' ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={abrirNovoProduto}>
                <IconPlus width={15} height={15} />
                Novo produto
              </button>
            ) : null}
            {visao === 'movimentacoes' ? (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => abrirMovimentacao(null, 'entrada')}
                disabled={produtos.length === 0}
              >
                <IconPlus width={15} height={15} />
                Movimentação
              </button>
            ) : null}
          </div>
          <nav className="mobile-tabs" aria-label="Navegação principal (mobile)">
            {ITENS_NAV.map((item) => {
              const ativo = visao === item.id
              const Icone = item.Icone
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`mobile-tab${ativo ? ' active' : ''}`}
                  onClick={() => navegar(item.id)}
                  aria-current={ativo ? 'page' : undefined}
                >
                  <Icone width={15} height={15} />
                  {item.rotulo}
                  <span className={`nav-count${item.id === 'alertas' && contagemPorVisao.alertas > 0 ? ' alert' : ''}`}>
                    {contagemPorVisao[item.id]}
                  </span>
                </button>
              )
            })}
          </nav>
        </div>

        <MockBanner />

        <main id="conteudo" className="main-content">
          <header className="page-header">
            <div>
              <p className="eyebrow">{cabecalho[visao].eyebrow}</p>
              <h1 className="page-title">{cabecalho[visao].titulo}</h1>
              <p className="page-subtitle">{cabecalho[visao].subtitulo}</p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => void recarregar()}
                disabled={carregando}
              >
                <IconRefresh width={16} height={16} className={carregando ? 'spin' : undefined} />
                Atualizar
              </button>
              {visao === 'produtos' ? (
                <button type="button" className="btn btn-primary" onClick={abrirNovoProduto}>
                  <IconPlus width={17} height={17} />
                  Novo produto
                </button>
              ) : null}
              {visao === 'movimentacoes' ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => abrirMovimentacao(null, 'entrada')}
                  disabled={produtos.length === 0}
                  title={produtos.length === 0 ? 'Cadastre um produto antes de registrar movimentações' : undefined}
                >
                  <IconPlus width={17} height={17} />
                  Registrar movimentação
                </button>
              ) : null}
            </div>
          </header>

          {visao === 'produtos' ? (
            <ProductsPanel
              produtos={produtos}
              alertas={alertas}
              carregando={carregando}
              erro={erro}
              onRecarregar={() => void recarregar()}
              onNovo={abrirNovoProduto}
              onEditar={abrirEdicao}
              onExcluir={setParaExcluir}
              onMovimentar={(produtoId) => abrirMovimentacao(produtoId, 'entrada')}
            />
          ) : null}

          {visao === 'movimentacoes' ? (
            <MovementsPanel
              movimentacoes={movimentacoes}
              carregando={carregando}
              erro={erro}
              onRecarregar={() => void recarregar()}
              onNovaMovimentacao={() => abrirMovimentacao(null, 'entrada')}
            />
          ) : null}

          {visao === 'alertas' ? (
            <AlertsPanel
              alertas={alertas}
              carregando={carregando}
              erro={erro}
              onRecarregar={() => void recarregar()}
              onRepor={(produtoId) => abrirMovimentacao(produtoId, 'entrada')}
            />
          ) : null}

          <footer style={{ marginTop: 28, display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', fontSize: '0.76rem', color: 'var(--muted)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconLayers width={14} height={14} />
              StockFlow · Controle de produtos, movimentações e estoque mínimo
            </span>
            <span>API: {API_URL}</span>
          </footer>
        </main>
      </div>

      <ProductModal
        aberto={produtoModal.aberto}
        produto={produtoModal.produto}
        categorias={categorias}
        onFechar={fecharProdutoModal}
        onSalvar={salvarProduto}
      />

      <MovementModal
        aberto={movimentoModal.aberto}
        produtos={produtos}
        produtoInicialId={movimentoModal.produtoId}
        tipoInicial={movimentoModal.tipo}
        onFechar={fecharMovimentacao}
        onSalvar={salvarMovimentacao}
      />

      <ConfirmDialog
        produto={paraExcluir}
        onFechar={() => setParaExcluir(null)}
        onConfirmar={confirmarExclusao}
      />

      {toast ? (
        <div
          key={toast.id}
          className={`toast ${toast.tipo}`}
          role={toast.tipo === 'error' ? 'alert' : 'status'}
          aria-live="polite"
        >
          {toast.tipo === 'success' ? (
            <IconCheckCircle width={19} height={19} style={{ flexShrink: 0, marginTop: 1, color: '#5eead4' }} />
          ) : (
            <IconAlertTriangle width={19} height={19} style={{ flexShrink: 0, marginTop: 1, color: '#fda4af' }} />
          )}
          <span style={{ flex: 1 }}>{toast.mensagem}</span>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setToast(null)}
            aria-label="Fechar notificação"
            style={{ width: 24, height: 24, color: '#cbd5e1' }}
          >
            <IconX width={15} height={15} />
          </button>
        </div>
      ) : null}
    </div>
  )
}
