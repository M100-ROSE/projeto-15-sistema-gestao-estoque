export type TipoMovimentacao = 'entrada' | 'saida'

export type StatusEstoque = 'sem-estoque' | 'baixo' | 'ok'

export interface Produto {
  id: string
  nome: string
  sku: string
  categoria: string
  preco: number
  quantidade: number
  estoqueMinimo: number
  descricao: string
  criadoEm?: string
  atualizadoEm?: string
}

export interface ProdutoPayload {
  nome: string
  sku: string
  categoria: string
  preco: number
  estoqueMinimo: number
  descricao: string
  /** Usado apenas na criação do produto. */
  quantidadeInicial?: number
}

export interface Movimentacao {
  id: string
  produtoId: string
  produtoNome: string
  tipo: TipoMovimentacao
  quantidade: number
  motivo: string
  data: string
  estoqueApos?: number
}

export interface MovimentacaoPayload {
  tipo: TipoMovimentacao
  quantidade: number
  motivo: string
}

export interface AlertaEstoque {
  produtoId: string
  produtoNome: string
  sku?: string
  categoria?: string
  quantidadeAtual: number
  estoqueMinimo: number
  sugestao: number
}

export interface ApiResult<T> {
  data: T
  mock: boolean
}
