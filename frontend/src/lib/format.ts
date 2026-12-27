import type { AlertaEstoque, Produto, StatusEstoque, TipoMovimentacao } from '../types'

const moeda = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const numero = new Intl.NumberFormat('pt-BR')

export function formatarMoeda(valor: number): string {
  return moeda.format(Number.isFinite(valor) ? valor : 0)
}

export function formatarNumero(valor: number): string {
  return numero.format(Number.isFinite(valor) ? valor : 0)
}

export function parseData(valor?: string | null): Date | null {
  if (!valor) return null
  const data = new Date(valor)
  return Number.isNaN(data.getTime()) ? null : data
}

export function formatarDataHora(valor?: string | null): string {
  const data = parseData(valor)
  if (!data) return '—'
  return data.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatarDataCurta(valor?: string | null): string {
  const data = parseData(valor)
  if (!data) return '—'
  return data.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function normalizarTipo(valor: unknown): TipoMovimentacao {
  const texto = String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
  if (texto.includes('said') || texto.includes('saida') || texto.includes('out') || texto.includes('exit')) {
    return 'saida'
  }
  return 'entrada'
}

export function classificarEstoque(produto: Pick<Produto, 'quantidade' | 'estoqueMinimo'>): StatusEstoque {
  if (produto.quantidade <= 0) return 'sem-estoque'
  if (produto.estoqueMinimo > 0 && produto.quantidade <= produto.estoqueMinimo) return 'baixo'
  return 'ok'
}

export const ROTULO_STATUS_ESTOQUE: Record<StatusEstoque, string> = {
  'sem-estoque': 'Sem estoque',
  baixo: 'Estoque baixo',
  ok: 'Em estoque',
}

export function derivarAlertas(produtos: Produto[]): AlertaEstoque[] {
  return produtos
    .filter((produto) => produto.quantidade <= produto.estoqueMinimo)
    .map((produto) => ({
      produtoId: produto.id,
      produtoNome: produto.nome,
      sku: produto.sku,
      categoria: produto.categoria,
      quantidadeAtual: produto.quantidade,
      estoqueMinimo: produto.estoqueMinimo,
      sugestao: Math.max(produto.estoqueMinimo * 2 - produto.quantidade, 1),
    }))
    .sort((a, b) => a.quantidadeAtual - a.estoqueMinimo - (b.quantidadeAtual - b.estoqueMinimo))
}

export function derivarCategorias(produtos: Produto[]): string[] {
  const vistas = new Set<string>()
  const lista: string[] = []
  produtos.forEach((produto) => {
    const categoria = produto.categoria.trim()
    if (categoria && !vistas.has(categoria)) {
      vistas.add(categoria)
      lista.push(categoria)
    }
  })
  return lista.sort((a, b) => a.localeCompare(b, 'pt-BR'))
}
