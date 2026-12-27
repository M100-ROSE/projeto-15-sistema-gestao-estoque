import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { mensagemDeErro } from '../lib/http'
import type { MovimentacaoPayload, Produto, TipoMovimentacao } from '../types'
import { IconAlertTriangle, IconArrowDownLeft, IconArrowUpRight, IconCheck, IconLoader, IconX } from './Icons'

interface MovementModalProps {
  aberto: boolean
  produtos: Produto[]
  produtoInicialId?: string | null
  tipoInicial?: TipoMovimentacao
  onFechar: () => void
  onSalvar: (produtoId: string, payload: MovimentacaoPayload) => Promise<void>
}

type Campo = 'produto' | 'quantidade' | 'motivo'
type Erros = Partial<Record<Campo, string>>

const MOTIVOS: Record<TipoMovimentacao, string[]> = {
  entrada: [
    'Compra de fornecedor',
    'Devolução de cliente',
    'Ajuste de inventário',
    'Transferência entre filiais',
    'Outro',
  ],
  saida: [
    'Venda',
    'Perda ou avaria',
    'Uso interno',
    'Devolução ao fornecedor',
    'Ajuste de inventário',
    'Transferência entre filiais',
    'Outro',
  ],
}

export default function MovementModal({
  aberto,
  produtos,
  produtoInicialId,
  tipoInicial,
  onFechar,
  onSalvar,
}: MovementModalProps) {
  const [tipo, setTipo] = useState<TipoMovimentacao>('entrada')
  const [produtoId, setProdutoId] = useState('')
  const [quantidade, setQuantidade] = useState('1')
  const [motivoOpcao, setMotivoOpcao] = useState(MOTIVOS.entrada[0])
  const [motivoOutro, setMotivoOutro] = useState('')
  const [tocados, setTocados] = useState<Partial<Record<Campo, boolean>>>({})
  const [tentouEnviar, setTentouEnviar] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [erroGeral, setErroGeral] = useState<string | null>(null)

  useEffect(() => {
    if (!aberto) return
    const tipoAtual = tipoInicial ?? 'entrada'
    setTipo(tipoAtual)
    setProdutoId(produtoInicialId ?? produtos[0]?.id ?? '')
    setQuantidade('1')
    setMotivoOpcao(MOTIVOS[tipoAtual][0])
    setMotivoOutro('')
    setTocados({})
    setTentouEnviar(false)
    setErroGeral(null)
    setEnviando(false)
  }, [aberto, produtoInicialId, tipoInicial, produtos])

  useEffect(() => {
    if (!aberto) return
    const overflowAnterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === 'Escape' && !enviando) onFechar()
    }

    window.addEventListener('keydown', aoTeclar)
    return () => {
      document.body.style.overflow = overflowAnterior
      window.removeEventListener('keydown', aoTeclar)
    }
  }, [aberto, enviando, onFechar])

  if (!aberto) return null

  const selecionado = produtos.find((produto) => produto.id === produtoId) ?? null
  const quantidadeNumero = /^\d+$/.test(quantidade.trim()) ? Number(quantidade) : Number.NaN

  function validar(): Erros {
    const erros: Erros = {}
    if (!selecionado) erros.produto = 'Selecione o produto da movimentação.'
    if (!Number.isInteger(quantidadeNumero) || quantidadeNumero < 1) {
      erros.quantidade = 'Informe uma quantidade inteira maior que zero.'
    } else if (tipo === 'saida' && selecionado && quantidadeNumero > selecionado.quantidade) {
      erros.quantidade =
        selecionado.quantidade === 0
          ? `"${selecionado.nome}" está sem estoque. Registre uma entrada antes de dar saída.`
          : `Estoque insuficiente: há apenas ${selecionado.quantidade} unidade(s) de "${selecionado.nome}".`
    }
    if (motivoOpcao === 'Outro') {
      if (motivoOutro.trim().length < 3) erros.motivo = 'Descreva o motivo com pelo menos 3 caracteres.'
    } else if (motivoOpcao.trim().length < 2) {
      erros.motivo = 'Selecione o motivo da movimentação.'
    }
    return erros
  }

  const erros = validar()

  function mostrarErro(campo: Campo): string | undefined {
    if (!tentouEnviar && !tocados[campo]) return undefined
    return erros[campo]
  }

  function marcarTocado(campo: Campo) {
    setTocados((atuais) => ({ ...atuais, [campo]: true }))
  }

  function escolherTipo(novoTipo: TipoMovimentacao) {
    if (enviando || novoTipo === tipo) return
    setTipo(novoTipo)
    setMotivoOpcao(MOTIVOS[novoTipo][0])
    setMotivoOutro('')
    setTocados({})
    setTentouEnviar(false)
    setErroGeral(null)
  }

  function focarPrimeiroErro(validacao: Erros) {
    const ordem: Campo[] = ['produto', 'quantidade', 'motivo']
    const primeiro = ordem.find((campo) => validacao[campo])
    if (!primeiro) return
    if (primeiro === 'produto') document.getElementById('mov-produto')?.focus()
    if (primeiro === 'quantidade') document.getElementById('mov-quantidade')?.focus()
    if (primeiro === 'motivo') {
      const id = motivoOpcao === 'Outro' ? 'mov-motivo-outro' : 'mov-motivo'
      document.getElementById(id)?.focus()
    }
  }

  async function aoEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (enviando) return
    setTentouEnviar(true)
    setErroGeral(null)

    const validacao = validar()
    if (Object.keys(validacao).length > 0) {
      focarPrimeiroErro(validacao)
      return
    }
    if (!selecionado) return

    const motivo = motivoOpcao === 'Outro' ? motivoOutro.trim() : motivoOpcao
    setEnviando(true)
    try {
      await onSalvar(selecionado.id, {
        tipo,
        quantidade: quantidadeNumero,
        motivo,
      })
      onFechar()
    } catch (falha) {
      setErroGeral(mensagemDeErro(falha, 'Não foi possível registrar a movimentação. Tente novamente.'))
    } finally {
      setEnviando(false)
    }
  }

  const quantidadeValida = Number.isInteger(quantidadeNumero) && quantidadeNumero > 0 ? quantidadeNumero : 0
  const projetado = selecionado
    ? selecionado.quantidade + (tipo === 'entrada' ? quantidadeValida : -quantidadeValida)
    : null

  return (
    <div
      className="modal-overlay"
      onMouseDown={(evento) => {
        if (evento.target === evento.currentTarget && !enviando) onFechar()
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-modal-movimentacao"
        aria-describedby="descricao-modal-movimentacao"
      >
        <div className="modal-header">
          <div>
            <h2 id="titulo-modal-movimentacao" className="modal-title">
              Registrar movimentação
            </h2>
            <p id="descricao-modal-movimentacao" className="modal-desc">
              Toda entrada ou saída atualiza o estoque do produto e fica registrada no histórico.
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onFechar}
            disabled={enviando}
            aria-label="Fechar formulário de movimentação"
          >
            <IconX width={18} height={18} />
          </button>
        </div>

        <form onSubmit={aoEnviar} noValidate>
          <div className="modal-body">
            {erroGeral ? (
              <div className="alert-banner" role="alert" style={{ marginBottom: 16 }}>
                <IconAlertTriangle width={18} height={18} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{erroGeral}</span>
              </div>
            ) : null}

            <div className="form-grid">
              <div className="full">
                <span className="label" id="rotulo-tipo-movimentacao">
                  Tipo de movimentação
                </span>
                <div className="segmented" role="group" aria-labelledby="rotulo-tipo-movimentacao">
                  <button
                    type="button"
                    className="entrada"
                    aria-pressed={tipo === 'entrada'}
                    onClick={() => escolherTipo('entrada')}
                    disabled={enviando}
                  >
                    <IconArrowDownLeft width={18} height={18} />
                    Entrada
                  </button>
                  <button
                    type="button"
                    className="saida"
                    aria-pressed={tipo === 'saida'}
                    onClick={() => escolherTipo('saida')}
                    disabled={enviando}
                  >
                    <IconArrowUpRight width={18} height={18} />
                    Saída
                  </button>
                </div>
              </div>

              <div className="full">
                <label htmlFor="mov-produto" className="label">
                  Produto
                </label>
                <select
                  id="mov-produto"
                  name="produto"
                  className="select"
                  value={produtoId}
                  onChange={(evento) => {
                    setProdutoId(evento.target.value)
                    marcarTocado('produto')
                  }}
                  onBlur={() => marcarTocado('produto')}
                  aria-required="true"
                  aria-invalid={mostrarErro('produto') ? 'true' : undefined}
                  aria-describedby={mostrarErro('produto') ? 'erro-mov-produto' : 'ajuda-mov-produto'}
                  disabled={enviando}
                >
                  {produtos.length === 0 ? <option value="">Nenhum produto cadastrado</option> : null}
                  {produtos.map((produto) => (
                    <option key={produto.id} value={produto.id}>
                      {produto.nome} — {produto.quantidade} em estoque
                    </option>
                  ))}
                </select>
                {mostrarErro('produto') ? (
                  <p id="erro-mov-produto" className="field-error">
                    {mostrarErro('produto')}
                  </p>
                ) : (
                  <p id="ajuda-mov-produto" className="field-hint">
                    {selecionado
                      ? `SKU ${selecionado.sku || '—'} · Estoque atual: ${selecionado.quantidade} unidade(s) · mínimo ${selecionado.estoqueMinimo}.`
                      : 'Selecione o produto que será movimentado.'}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="mov-quantidade" className="label">
                  Quantidade
                </label>
                <input
                  id="mov-quantidade"
                  name="quantidade"
                  type="number"
                  min={1}
                  max={tipo === 'saida' && selecionado ? Math.max(selecionado.quantidade, 0) : undefined}
                  step={1}
                  inputMode="numeric"
                  className="input"
                  value={quantidade}
                  onChange={(evento) => setQuantidade(evento.target.value)}
                  onBlur={() => marcarTocado('quantidade')}
                  aria-required="true"
                  aria-invalid={mostrarErro('quantidade') ? 'true' : undefined}
                  aria-describedby={mostrarErro('quantidade') ? 'erro-mov-quantidade' : 'ajuda-mov-quantidade'}
                  disabled={enviando}
                />
                {mostrarErro('quantidade') ? (
                  <p id="erro-mov-quantidade" className="field-error">
                    {mostrarErro('quantidade')}
                  </p>
                ) : (
                  <p id="ajuda-mov-quantidade" className="field-hint">
                    {tipo === 'saida' && selecionado
                      ? `Máximo disponível para saída: ${selecionado.quantidade}.`
                      : 'Informe quantas unidades estão entrando.'}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="mov-motivo" className="label">
                  Motivo
                </label>
                <select
                  id="mov-motivo"
                  name="motivo"
                  className="select"
                  value={motivoOpcao}
                  onChange={(evento) => {
                    setMotivoOpcao(evento.target.value)
                    marcarTocado('motivo')
                  }}
                  onBlur={() => marcarTocado('motivo')}
                  aria-required="true"
                  aria-invalid={mostrarErro('motivo') && motivoOpcao !== 'Outro' ? 'true' : undefined}
                  aria-describedby={
                    mostrarErro('motivo') && motivoOpcao !== 'Outro' ? 'erro-mov-motivo' : undefined
                  }
                  disabled={enviando}
                >
                  {MOTIVOS[tipo].map((motivo) => (
                    <option key={motivo} value={motivo}>
                      {motivo}
                    </option>
                  ))}
                </select>
                {mostrarErro('motivo') && motivoOpcao !== 'Outro' ? (
                  <p id="erro-mov-motivo" className="field-error">
                    {mostrarErro('motivo')}
                  </p>
                ) : null}
              </div>

              {motivoOpcao === 'Outro' ? (
                <div className="full">
                  <label htmlFor="mov-motivo-outro" className="label">
                    Descreva o motivo
                  </label>
                  <input
                    id="mov-motivo-outro"
                    name="motivoOutro"
                    type="text"
                    className="input"
                    value={motivoOutro}
                    onChange={(evento) => setMotivoOutro(evento.target.value)}
                    onBlur={() => marcarTocado('motivo')}
                    placeholder="Ex.: Transferência para a loja do centro"
                    autoComplete="off"
                    aria-required="true"
                    aria-invalid={mostrarErro('motivo') ? 'true' : undefined}
                    aria-describedby={mostrarErro('motivo') ? 'erro-mov-motivo-outro' : undefined}
                    disabled={enviando}
                  />
                  {mostrarErro('motivo') ? (
                    <p id="erro-mov-motivo-outro" className="field-error">
                      {mostrarErro('motivo')}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {selecionado ? (
                <div className="full">
                  <div className="summary-box">
                    <span>
                      Estoque atual: <strong>{selecionado.quantidade} unidade(s)</strong>
                    </span>
                    <span>
                      Estoque após a movimentação:{' '}
                      <strong className={projetado !== null && projetado < 0 ? 'neg' : undefined}>
                        {projetado !== null ? `${projetado} unidade(s)` : '—'}
                      </strong>
                    </span>
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onFechar} disabled={enviando}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={enviando || produtos.length === 0}>
              {enviando ? (
                <IconLoader width={17} height={17} className="spin" />
              ) : tipo === 'entrada' ? (
                <IconArrowDownLeft width={17} height={17} />
              ) : (
                <IconArrowUpRight width={17} height={17} />
              )}
              {enviando ? 'Registrando...' : tipo === 'entrada' ? 'Registrar entrada' : 'Registrar saída'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
