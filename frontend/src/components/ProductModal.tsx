import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { mensagemDeErro } from '../lib/http'
import type { Produto, ProdutoPayload } from '../types'
import { IconAlertTriangle, IconCheck, IconLoader, IconX } from './Icons'

interface ProductModalProps {
  aberto: boolean
  produto: Produto | null
  categorias: string[]
  onFechar: () => void
  onSalvar: (payload: ProdutoPayload, id: string | null) => Promise<void>
}

type Campo = 'nome' | 'sku' | 'categoria' | 'preco' | 'estoqueMinimo' | 'quantidadeInicial'
type Erros = Partial<Record<Campo, string>>

const IDS_CAMPOS: Record<Campo, string> = {
  nome: 'produto-nome',
  sku: 'produto-sku',
  categoria: 'produto-categoria',
  preco: 'produto-preco',
  estoqueMinimo: 'produto-estoque-minimo',
  quantidadeInicial: 'produto-quantidade-inicial',
}

function converterNumero(valor: string): number {
  const limpo = valor.trim()
  if (!limpo) return Number.NaN
  if (limpo.includes(',')) {
    return Number(limpo.replace(/\./g, '').replace(',', '.'))
  }
  return Number(limpo)
}

function inteiroNaoNegativo(valor: string): number {
  const limpo = valor.trim()
  if (!/^\d+$/.test(limpo)) return Number.NaN
  return Number(limpo)
}

export default function ProductModal({ aberto, produto, categorias, onFechar, onSalvar }: ProductModalProps) {
  const [nome, setNome] = useState('')
  const [sku, setSku] = useState('')
  const [categoria, setCategoria] = useState('')
  const [preco, setPreco] = useState('')
  const [estoqueMinimo, setEstoqueMinimo] = useState('5')
  const [quantidadeInicial, setQuantidadeInicial] = useState('0')
  const [descricao, setDescricao] = useState('')
  const [tocados, setTocados] = useState<Partial<Record<Campo, boolean>>>({})
  const [tentouEnviar, setTentouEnviar] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const nomeRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!aberto) return
    setNome(produto?.nome ?? '')
    setSku(produto?.sku ?? '')
    setCategoria(produto?.categoria ?? '')
    setPreco(produto ? String(produto.preco).replace('.', ',') : '')
    setEstoqueMinimo(produto ? String(produto.estoqueMinimo) : '5')
    setQuantidadeInicial('0')
    setDescricao(produto?.descricao ?? '')
    setTocados({})
    setTentouEnviar(false)
    setErroGeral(null)
    setEnviando(false)
    const temporizador = window.setTimeout(() => nomeRef.current?.focus(), 40)
    return () => window.clearTimeout(temporizador)
  }, [aberto, produto])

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

  const editando = Boolean(produto)

  function validar(): Erros {
    const erros: Erros = {}
    if (nome.trim().length < 2) erros.nome = 'Informe o nome do produto (mínimo de 2 caracteres).'
    if (!sku.trim()) erros.sku = 'Informe o código SKU.'
    if (!categoria.trim()) erros.categoria = 'Informe a categoria do produto.'
    const precoNumero = converterNumero(preco)
    if (!Number.isFinite(precoNumero) || precoNumero < 0) {
      erros.preco = 'Informe um preço válido, maior ou igual a zero.'
    }
    const minimoNumero = inteiroNaoNegativo(estoqueMinimo)
    if (!Number.isInteger(minimoNumero) || minimoNumero < 0) {
      erros.estoqueMinimo = 'Informe um número inteiro maior ou igual a zero.'
    }
    if (!editando) {
      const quantidadeNumero = inteiroNaoNegativo(quantidadeInicial)
      if (!Number.isInteger(quantidadeNumero) || quantidadeNumero < 0) {
        erros.quantidadeInicial = 'Informe uma quantidade inteira maior ou igual a zero.'
      }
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

  async function aoEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (enviando) return
    setTentouEnviar(true)
    setErroGeral(null)

    const validacao = validar()
    const primeiroErro = (Object.keys(IDS_CAMPOS) as Campo[]).find((campo) => validacao[campo])
    if (primeiroErro) {
      document.getElementById(IDS_CAMPOS[primeiroErro])?.focus()
      return
    }

    const payload: ProdutoPayload = {
      nome: nome.trim(),
      sku: sku.trim().toUpperCase(),
      categoria: categoria.trim(),
      preco: Number(converterNumero(preco).toFixed(2)),
      estoqueMinimo: inteiroNaoNegativo(estoqueMinimo),
      descricao: descricao.trim(),
    }
    if (!editando) {
      payload.quantidadeInicial = inteiroNaoNegativo(quantidadeInicial)
    }

    setEnviando(true)
    try {
      await onSalvar(payload, produto?.id ?? null)
      onFechar()
    } catch (falha) {
      setErroGeral(mensagemDeErro(falha, 'Não foi possível salvar o produto. Tente novamente.'))
    } finally {
      setEnviando(false)
    }
  }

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
        aria-labelledby="titulo-modal-produto"
        aria-describedby="descricao-modal-produto"
      >
        <div className="modal-header">
          <div>
            <h2 id="titulo-modal-produto" className="modal-title">
              {editando ? 'Editar produto' : 'Novo produto'}
            </h2>
            <p id="descricao-modal-produto" className="modal-desc">
              {editando
                ? 'Atualize os dados cadastrais. A quantidade em estoque é alterada somente por movimentações.'
                : 'Cadastre o produto e informe o estoque inicial e o ponto de reposição.'}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onFechar}
            disabled={enviando}
            aria-label="Fechar formulário de produto"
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
                <label htmlFor="produto-nome" className="label">
                  Nome do produto
                </label>
                <input
                  ref={nomeRef}
                  id="produto-nome"
                  name="nome"
                  type="text"
                  className="input"
                  value={nome}
                  onChange={(evento) => setNome(evento.target.value)}
                  onBlur={() => marcarTocado('nome')}
                  placeholder="Ex.: Café Torrado 450g"
                  autoComplete="off"
                  aria-required="true"
                  aria-invalid={mostrarErro('nome') ? 'true' : undefined}
                  aria-describedby={mostrarErro('nome') ? 'erro-produto-nome' : undefined}
                  disabled={enviando}
                />
                {mostrarErro('nome') ? (
                  <p id="erro-produto-nome" className="field-error">
                    {mostrarErro('nome')}
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor="produto-sku" className="label">
                  SKU
                </label>
                <input
                  id="produto-sku"
                  name="sku"
                  type="text"
                  className="input"
                  style={{ fontFamily: 'var(--mono)' }}
                  value={sku}
                  onChange={(evento) => setSku(evento.target.value.toUpperCase())}
                  onBlur={() => marcarTocado('sku')}
                  placeholder="Ex.: ALI-001"
                  autoComplete="off"
                  spellCheck={false}
                  aria-required="true"
                  aria-invalid={mostrarErro('sku') ? 'true' : undefined}
                  aria-describedby={mostrarErro('sku') ? 'erro-produto-sku' : 'ajuda-produto-sku'}
                  disabled={enviando}
                />
                {mostrarErro('sku') ? (
                  <p id="erro-produto-sku" className="field-error">
                    {mostrarErro('sku')}
                  </p>
                ) : (
                  <p id="ajuda-produto-sku" className="field-hint">
                    Código único de identificação interna.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="produto-categoria" className="label">
                  Categoria
                </label>
                <input
                  id="produto-categoria"
                  name="categoria"
                  type="text"
                  className="input"
                  list="lista-categorias-produto"
                  value={categoria}
                  onChange={(evento) => setCategoria(evento.target.value)}
                  onBlur={() => marcarTocado('categoria')}
                  placeholder="Selecione ou digite uma nova"
                  autoComplete="off"
                  aria-required="true"
                  aria-invalid={mostrarErro('categoria') ? 'true' : undefined}
                  aria-describedby={mostrarErro('categoria') ? 'erro-produto-categoria' : 'ajuda-produto-categoria'}
                  disabled={enviando}
                />
                <datalist id="lista-categorias-produto">
                  {categorias.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
                {mostrarErro('categoria') ? (
                  <p id="erro-produto-categoria" className="field-error">
                    {mostrarErro('categoria')}
                  </p>
                ) : (
                  <p id="ajuda-produto-categoria" className="field-hint">
                    Escolha uma categoria existente ou informe uma nova.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="produto-preco" className="label">
                  Preço unitário (R$)
                </label>
                <input
                  id="produto-preco"
                  name="preco"
                  type="text"
                  inputMode="decimal"
                  className="input"
                  value={preco}
                  onChange={(evento) => setPreco(evento.target.value)}
                  onBlur={() => marcarTocado('preco')}
                  placeholder="0,00"
                  autoComplete="off"
                  aria-required="true"
                  aria-invalid={mostrarErro('preco') ? 'true' : undefined}
                  aria-describedby={mostrarErro('preco') ? 'erro-produto-preco' : 'ajuda-produto-preco'}
                  disabled={enviando}
                />
                {mostrarErro('preco') ? (
                  <p id="erro-produto-preco" className="field-error">
                    {mostrarErro('preco')}
                  </p>
                ) : (
                  <p id="ajuda-produto-preco" className="field-hint">
                    Use vírgula para os centavos. Ex.: 24,90.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="produto-estoque-minimo" className="label">
                  Estoque mínimo
                </label>
                <input
                  id="produto-estoque-minimo"
                  name="estoqueMinimo"
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  className="input"
                  value={estoqueMinimo}
                  onChange={(evento) => setEstoqueMinimo(evento.target.value)}
                  onBlur={() => marcarTocado('estoqueMinimo')}
                  aria-required="true"
                  aria-invalid={mostrarErro('estoqueMinimo') ? 'true' : undefined}
                  aria-describedby={
                    mostrarErro('estoqueMinimo') ? 'erro-produto-estoque-minimo' : 'ajuda-produto-estoque-minimo'
                  }
                  disabled={enviando}
                />
                {mostrarErro('estoqueMinimo') ? (
                  <p id="erro-produto-estoque-minimo" className="field-error">
                    {mostrarErro('estoqueMinimo')}
                  </p>
                ) : (
                  <p id="ajuda-produto-estoque-minimo" className="field-hint">
                    O produto entra em alerta quando o estoque ficar igual ou abaixo deste valor.
                  </p>
                )}
              </div>

              {!editando ? (
                <div className="full">
                  <label htmlFor="produto-quantidade-inicial" className="label">
                    Quantidade inicial em estoque
                  </label>
                  <input
                    id="produto-quantidade-inicial"
                    name="quantidadeInicial"
                    type="number"
                    min={0}
                    step={1}
                    inputMode="numeric"
                    className="input"
                    value={quantidadeInicial}
                    onChange={(evento) => setQuantidadeInicial(evento.target.value)}
                    onBlur={() => marcarTocado('quantidadeInicial')}
                    aria-required="true"
                    aria-invalid={mostrarErro('quantidadeInicial') ? 'true' : undefined}
                    aria-describedby={
                      mostrarErro('quantidadeInicial')
                        ? 'erro-produto-quantidade-inicial'
                        : 'ajuda-produto-quantidade-inicial'
                    }
                    disabled={enviando}
                  />
                  {mostrarErro('quantidadeInicial') ? (
                    <p id="erro-produto-quantidade-inicial" className="field-error">
                      {mostrarErro('quantidadeInicial')}
                    </p>
                  ) : (
                    <p id="ajuda-produto-quantidade-inicial" className="field-hint">
                      Se maior que zero, uma entrada de “Estoque inicial” é registrada automaticamente.
                    </p>
                  )}
                </div>
              ) : (
                <div className="full">
                  <div className="summary-box">
                    <span>
                      Estoque atual: <strong>{produto?.quantidade ?? 0} unidade(s)</strong>
                    </span>
                    <span>Para alterar a quantidade, registre uma movimentação.</span>
                  </div>
                </div>
              )}

              <div className="full">
                <label htmlFor="produto-descricao" className="label">
                  Descrição <span style={{ fontWeight: 500, color: 'var(--muted)' }}>(opcional)</span>
                </label>
                <textarea
                  id="produto-descricao"
                  name="descricao"
                  className="textarea"
                  value={descricao}
                  onChange={(evento) => setDescricao(evento.target.value)}
                  placeholder="Detalhes como marca, tamanho, embalagem ou observações internas."
                  rows={3}
                  disabled={enviando}
                />
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onFechar} disabled={enviando}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={enviando}>
              {enviando ? (
                <IconLoader width={17} height={17} className="spin" />
              ) : (
                <IconCheck width={17} height={17} />
              )}
              {enviando ? 'Salvando...' : editando ? 'Salvar alterações' : 'Cadastrar produto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
