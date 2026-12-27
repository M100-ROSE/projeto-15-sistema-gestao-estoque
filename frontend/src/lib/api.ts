import type {
  AlertaEstoque,
  ApiResult,
  Movimentacao,
  MovimentacaoPayload,
  Produto,
  ProdutoPayload,
} from '../types'
import { ApiError } from './http'
import { normalizarTipo } from './format'
import {
  mockAtualizarProduto,
  mockCriarProduto,
  mockExcluirProduto,
  mockListarAlertas,
  mockListarCategorias,
  mockListarMovimentacoes,
  mockListarProdutos,
  mockRegistrarMovimentacao,
} from './mock'

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')

export const EVENTO_API = 'estoque:api-status'

const TIMEOUT_MS = 8000
const JANELA_OFFLINE_MS = 8000

let offlineAte = 0

type Objeto = Record<string, unknown>

function anunciar(mock: boolean, mensagem?: string): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(EVENTO_API, { detail: { mock, mensagem } }))
}

function comoObjeto(valor: unknown): Objeto | null {
  return valor !== null && typeof valor === 'object' && !Array.isArray(valor) ? (valor as Objeto) : null
}

function campo(obj: Objeto | null, ...chaves: string[]): unknown {
  if (!obj) return undefined
  for (const chave of chaves) {
    const valor = obj[chave]
    if (valor !== undefined && valor !== null) return valor
  }
  return undefined
}

function texto(valor: unknown, padrao = ''): string {
  if (typeof valor === 'string') return valor
  if (typeof valor === 'number' && Number.isFinite(valor)) return String(valor)
  return padrao
}

function numero(valor: unknown, padrao = 0): number {
  if (typeof valor === 'number' && Number.isFinite(valor)) return valor
  if (typeof valor === 'string') {
    let limpo = valor.replace(/[^\d,.-]/g, '').trim()
    if (!limpo) return padrao
    if (limpo.includes(',')) limpo = limpo.replace(/\./g, '').replace(',', '.')
    const convertido = Number.parseFloat(limpo)
    return Number.isFinite(convertido) ? convertido : padrao
  }
  return padrao
}

function textoCategoria(valor: unknown, padrao = 'Sem categoria'): string {
  if (typeof valor === 'string' && valor.trim()) return valor.trim()
  const obj = comoObjeto(valor)
  if (obj) {
    const nome = texto(campo(obj, 'nome', 'name', 'titulo', 'categoria', 'descricao'))
    if (nome.trim()) return nome.trim()
  }
  return padrao
}

function desembrulharLista(json: unknown, chaves: string[]): unknown[] | null {
  if (Array.isArray(json)) return json
  const obj = comoObjeto(json)
  if (!obj) return null
  for (const chave of chaves) {
    const valor = obj[chave]
    if (Array.isArray(valor)) return valor
  }
  const data = obj.data
  if (Array.isArray(data)) return data
  const dataObj = comoObjeto(data)
  if (dataObj) {
    for (const chave of [...chaves, 'data']) {
      const valor = dataObj[chave]
      if (Array.isArray(valor)) return valor
    }
  }
  return null
}

function desembrulharObjeto(json: unknown, chaves: string[]): Objeto | null {
  const obj = comoObjeto(json)
  if (!obj) return null
  for (const chave of chaves) {
    const interno = comoObjeto(obj[chave])
    if (interno) return interno
  }
  const data = comoObjeto(obj.data)
  if (data && !campo(obj, 'id', '_id', 'nome', 'sku')) return data
  return obj
}

function normalizarProduto(bruto: unknown): Produto {
  const o = comoObjeto(bruto) ?? {}
  return {
    id: texto(campo(o, 'id', '_id', 'produtoId', 'produto_id')),
    nome: texto(campo(o, 'nome', 'name', 'titulo'), 'Produto sem nome'),
    sku: texto(campo(o, 'sku', 'codigo', 'code', 'referencia')),
    categoria: textoCategoria(campo(o, 'categoria', 'category', 'categoriaNome', 'categoria_nome', 'grupo')),
    preco: Math.max(
      0,
      numero(campo(o, 'preco', 'precoUnitario', 'preco_unitario', 'price', 'valor', 'valorUnitario', 'valor_unitario'), 0),
    ),
    quantidade: Math.floor(
      numero(
        campo(
          o,
          'quantidade',
          'quantidadeEstoque',
          'quantidade_estoque',
          'estoque',
          'estoqueAtual',
          'estoque_atual',
          'qtd',
          'quantity',
        ),
        0,
      ),
    ),
    estoqueMinimo: Math.max(
      0,
      Math.floor(
        numero(campo(o, 'estoqueMinimo', 'estoque_minimo', 'minimo', 'minimumStock', 'minimum_stock', 'estoqueMin'), 0),
      ),
    ),
    descricao: texto(campo(o, 'descricao', 'description', 'detalhes')),
    criadoEm: texto(campo(o, 'criadoEm', 'criado_em', 'createdAt', 'created_at')) || undefined,
    atualizadoEm: texto(campo(o, 'atualizadoEm', 'atualizado_em', 'updatedAt', 'updated_at')) || undefined,
  }
}

function normalizarMovimentacao(bruto: unknown, indice = 0): Movimentacao {
  const o = comoObjeto(bruto) ?? {}
  const produtoObj = comoObjeto(campo(o, 'produto'))
  const produtoId =
    texto(campo(o, 'produtoId', 'produto_id', 'productId', 'product_id')) || texto(campo(produtoObj, 'id', '_id'))
  const data = texto(
    campo(
      o,
      'data',
      'criadoEm',
      'criado_em',
      'createdAt',
      'created_at',
      'dataMovimentacao',
      'data_movimentacao',
      'dataHora',
      'data_hora',
      'timestamp',
    ),
  )
  const estoqueAposBruto = campo(
    o,
    'estoquePosterior',
    'estoque_posterior',
    'estoqueApos',
    'estoque_apos',
    'saldoApos',
    'saldo_apos',
    'quantidadeApos',
    'quantidade_apos',
    'estoqueAtual',
    'estoque_atual',
  )
  const motivo = texto(campo(o, 'motivo', 'reason', 'observacao', 'justificativa', 'descricao')).trim()

  return {
    id: texto(campo(o, 'id', '_id', 'movimentacaoId', 'movimentacao_id')) || `mov-${indice}-${data}`,
    produtoId,
    produtoNome:
      texto(campo(o, 'produtoNome', 'produto_nome', 'nomeProduto', 'nome_produto', 'productName')) ||
      texto(campo(produtoObj, 'nome', 'name')) ||
      (produtoId ? `Produto #${produtoId}` : 'Produto'),
    tipo: normalizarTipo(campo(o, 'tipo', 'type', 'operacao', 'movimento')),
    quantidade: Math.max(1, Math.floor(numero(campo(o, 'quantidade', 'quantity', 'qtd'), 1))),
    motivo: motivo || 'Sem motivo informado',
    data,
    estoqueApos: estoqueAposBruto !== undefined ? numero(estoqueAposBruto, 0) : undefined,
  }
}

function normalizarAlerta(bruto: unknown, indice = 0): AlertaEstoque {
  const o = comoObjeto(bruto) ?? {}
  const produtoObj = comoObjeto(campo(o, 'produto'))
  const produtoId =
    texto(campo(o, 'produtoId', 'produto_id', 'productId', 'product_id', 'id')) ||
    texto(campo(produtoObj, 'id', '_id'))
  const quantidadeAtual = Math.max(
    0,
    Math.floor(
      numero(
        campo(
          o,
          'quantidadeAtual',
          'quantidade_atual',
          'quantidade',
          'estoqueAtual',
          'estoque_atual',
          'quantidadeEstoque',
          'quantidade_estoque',
        ),
        0,
      ),
    ),
  )
  const estoqueMinimo = Math.max(
    0,
    Math.floor(numero(campo(o, 'estoqueMinimo', 'estoque_minimo', 'minimo', 'estoqueMin'), 0)),
  )
  const sugestaoBruta = campo(o, 'sugestao', 'sugestaoReposicao', 'sugestao_reposicao', 'repor', 'quantidadeSugerida')

  return {
    produtoId,
    produtoNome:
      texto(campo(o, 'produtoNome', 'produto_nome', 'nomeProduto', 'nome_produto', 'nome')) ||
      texto(campo(produtoObj, 'nome', 'name')) ||
      (produtoId ? `Produto #${produtoId}` : `Produto ${indice + 1}`),
    sku: texto(campo(o, 'sku', 'codigo', 'codigoSku')) || texto(campo(produtoObj, 'sku')),
    categoria:
      texto(campo(o, 'categoria', 'categoriaNome', 'categoria_nome', 'category')) ||
      texto(campo(produtoObj, 'categoria')),
    quantidadeAtual,
    estoqueMinimo,
    sugestao:
      sugestaoBruta !== undefined
        ? Math.max(1, Math.floor(numero(sugestaoBruta, 1)))
        : Math.max(estoqueMinimo * 2 - quantidadeAtual, 1),
  }
}

function normalizarCategorias(json: unknown): string[] | null {
  let lista: unknown[] | null = null
  if (Array.isArray(json)) {
    lista = json
  } else {
    const obj = comoObjeto(json)
    if (!obj) return null
    for (const chave of ['categorias', 'items', 'results', 'dados']) {
      const valor = obj[chave]
      if (Array.isArray(valor)) {
        lista = valor
        break
      }
    }
    if (!lista) {
      const data = obj.data
      if (Array.isArray(data)) lista = data
      else {
        const dataObj = comoObjeto(data)
        if (dataObj) {
          for (const chave of ['categorias', 'items', 'results', 'data']) {
            const valor = dataObj[chave]
            if (Array.isArray(valor)) {
              lista = valor
              break
            }
          }
        }
      }
    }
  }
  if (!lista) return null

  const vistas = new Set<string>()
  const categorias: string[] = []
  lista.forEach((item) => {
    const nome = typeof item === 'string' ? item.trim() : textoCategoria(item, '').trim()
    const chave = nome.toLowerCase()
    if (nome && !vistas.has(chave)) {
      vistas.add(chave)
      categorias.push(nome)
    }
  })
  return categorias.sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

function extrairMensagem(json: unknown): string | null {
  const o = comoObjeto(json)
  if (!o) return null
  const direta = campo(o, 'mensagem', 'message', 'error', 'erro', 'detail', 'title')
  const titulo = typeof direta === 'string' && direta.trim() ? direta.trim() : null
  let detalhe: string | null = null

  // Formato do backend .NET: { erro, detalhes: ["..."] } / { erro, detalhes: { campo: ["..."] } }
  const detalhes = campo(o, 'detalhes', 'details')
  if (Array.isArray(detalhes) && typeof detalhes[0] === 'string' && detalhes[0].trim()) {
    detalhe = detalhes[0].trim()
  } else {
    const erros = comoObjeto(campo(o, 'errors', 'erros'))
    const mapa = erros ?? comoObjeto(detalhes)
    if (mapa) {
      for (const chave of Object.keys(mapa)) {
        const valor = mapa[chave]
        if (Array.isArray(valor) && valor.length > 0 && typeof valor[0] === 'string' && valor[0].trim()) {
          detalhe = valor[0].trim()
          break
        }
        if (typeof valor === 'string' && valor.trim()) {
          detalhe = valor.trim()
          break
        }
      }
    }
  }

  if (titulo && detalhe && detalhe.toLowerCase() !== titulo.toLowerCase()) return `${titulo}: ${detalhe}`
  return titulo ?? detalhe
}

async function requisitar<T>(caminho: string, init?: RequestInit): Promise<T> {
  const controlador = new AbortController()
  const temporizador = setTimeout(() => controlador.abort(), TIMEOUT_MS)
  let resposta: Response

  try {
    resposta = await fetch(`${API_URL}${caminho}`, {
      ...init,
      signal: controlador.signal,
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init?.headers || {}),
      },
    })
  } catch {
    clearTimeout(temporizador)
    throw new ApiError('Não foi possível conectar à API.', 0)
  }
  clearTimeout(temporizador)

  const corpo = await resposta.text()
  let json: unknown = null
  if (corpo.trim()) {
    try {
      json = JSON.parse(corpo)
    } catch {
      if (resposta.ok) throw new ApiError('A API retornou uma resposta inesperada.', 502)
    }
  }

  if (!resposta.ok) {
    throw new ApiError(extrairMensagem(json) || `Erro ${resposta.status} ao processar a solicitação.`, resposta.status)
  }

  return json as T
}

function deveUsarFallback(erro: unknown): boolean {
  return erro instanceof ApiError && (erro.status === 0 || erro.status >= 500)
}

async function comFallback<T>(remoto: () => Promise<T>, fallback: () => Promise<T>): Promise<ApiResult<T>> {
  if (offlineAte > Date.now()) {
    anunciar(true)
    const data = await fallback()
    return { data, mock: true }
  }

  try {
    const data = await remoto()
    if (offlineAte <= Date.now()) {
      offlineAte = 0
      anunciar(false)
    }
    return { data, mock: false }
  } catch (erro) {
    if (!deveUsarFallback(erro)) throw erro
    offlineAte = Date.now() + JANELA_OFFLINE_MS
    anunciar(true, erro instanceof Error ? erro.message : undefined)
    const data = await fallback()
    return { data, mock: true }
  }
}

export function listarProdutos(): Promise<ApiResult<Produto[]>> {
  return comFallback(
    async () => {
      const json = await requisitar<unknown>('/api/produtos')
      const lista = desembrulharLista(json, ['produtos', 'items', 'results', 'dados'])
      if (!lista) throw new ApiError('Formato inesperado na listagem de produtos.', 502)
      return lista.map(normalizarProduto)
    },
    mockListarProdutos,
  )
}

export function criarProduto(payload: ProdutoPayload): Promise<ApiResult<Produto>> {
  return comFallback(
    async () => {
      const quantidadeInicial = payload.quantidadeInicial ?? 0
      const json = await requisitar<unknown>('/api/produtos', {
        method: 'POST',
        body: JSON.stringify({
          nome: payload.nome,
          sku: payload.sku,
          categoria: payload.categoria,
          preco: payload.preco,
          quantidade: quantidadeInicial,
          estoqueMinimo: payload.estoqueMinimo,
          descricao: payload.descricao,
        }),
      })
      const bruto = desembrulharObjeto(json, ['produto'])
      if (!bruto) throw new ApiError('A API não retornou o produto criado.', 502)
      return normalizarProduto(bruto)
    },
    () => mockCriarProduto(payload),
  )
}

export function atualizarProduto(
  id: string,
  payload: ProdutoPayload,
  quantidadeAtual = 0,
): Promise<ApiResult<Produto>> {
  return comFallback(
    async () => {
      const json = await requisitar<unknown>(`/api/produtos/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify({
          nome: payload.nome,
          sku: payload.sku,
          categoria: payload.categoria,
          preco: payload.preco,
          // O PUT do backend é substituição completa e exige `quantidade`.
          // Enviamos o saldo atual para não alterá-lo; mudanças de saldo usam /movimentacoes.
          quantidade: quantidadeAtual,
          estoqueMinimo: payload.estoqueMinimo,
          descricao: payload.descricao,
        }),
      })
      const bruto = desembrulharObjeto(json, ['produto'])
      if (!bruto) throw new ApiError('A API não retornou o produto atualizado.', 502)
      return normalizarProduto(bruto)
    },
    () => mockAtualizarProduto(id, payload),
  )
}

export function excluirProduto(id: string): Promise<ApiResult<null>> {
  return comFallback(
    async () => {
      await requisitar<unknown>(`/api/produtos/${encodeURIComponent(id)}`, { method: 'DELETE' })
      return null
    },
    () => mockExcluirProduto(id),
  )
}

export function registrarMovimentacao(
  produtoId: string,
  payload: MovimentacaoPayload,
): Promise<ApiResult<Movimentacao>> {
  return comFallback(
    async () => {
      const json = await requisitar<unknown>(`/api/produtos/${encodeURIComponent(produtoId)}/movimentacoes`, {
        method: 'POST',
        body: JSON.stringify({
          tipo: payload.tipo,
          quantidade: payload.quantidade,
          motivo: payload.motivo,
        }),
      })
      const bruto = desembrulharObjeto(json, ['movimentacao', 'movimento'])
      if (!bruto) throw new ApiError('A API não retornou a movimentação registrada.', 502)
      return normalizarMovimentacao(bruto)
    },
    () => mockRegistrarMovimentacao(produtoId, payload),
  )
}

export function listarMovimentacoes(): Promise<ApiResult<Movimentacao[]>> {
  return comFallback(
    async () => {
      const json = await requisitar<unknown>('/api/movimentacoes')
      const lista = desembrulharLista(json, ['movimentacoes', 'movimentos', 'items', 'results', 'dados'])
      if (!lista) throw new ApiError('Formato inesperado na listagem de movimentações.', 502)
      return lista.map((item, indice) => normalizarMovimentacao(item, indice))
    },
    mockListarMovimentacoes,
  )
}

export function listarAlertas(): Promise<ApiResult<AlertaEstoque[]>> {
  return comFallback(
    async () => {
      const json = await requisitar<unknown>('/api/alertas')
      const lista = desembrulharLista(json, ['alertas', 'items', 'results', 'dados'])
      if (!lista) throw new ApiError('Formato inesperado na listagem de alertas.', 502)
      return lista.map((item, indice) => normalizarAlerta(item, indice))
    },
    mockListarAlertas,
  )
}

export function listarCategorias(): Promise<ApiResult<string[]>> {
  return comFallback(
    async () => {
      const json = await requisitar<unknown>('/api/categorias')
      const categorias = normalizarCategorias(json)
      if (!categorias) throw new ApiError('Formato inesperado na listagem de categorias.', 502)
      return categorias
    },
    mockListarCategorias,
  )
}
