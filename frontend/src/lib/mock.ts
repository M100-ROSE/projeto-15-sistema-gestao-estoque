import type {
  AlertaEstoque,
  Movimentacao,
  MovimentacaoPayload,
  Produto,
  ProdutoPayload,
} from '../types'
import { ApiError } from './http'

const CHAVE_DB = 'stockflow:mock-db:v1'

interface BancoMock {
  produtos: Produto[]
  movimentacoes: Movimentacao[]
  categorias: string[]
}

function horasAtras(horas: number): string {
  return new Date(Date.now() - horas * 60 * 60 * 1000).toISOString()
}

function bancoInicial(): BancoMock {
  const produtos: Produto[] = [
    {
      id: '1',
      nome: 'Café Torrado 450g',
      sku: 'ALI-001',
      categoria: 'Alimentos',
      preco: 24.9,
      quantidade: 4,
      estoqueMinimo: 10,
      descricao: 'Café especial torrado em grãos, embalagem de 450g.',
      criadoEm: horasAtras(720),
      atualizadoEm: horasAtras(5),
    },
    {
      id: '2',
      nome: 'Mouse sem fio M220',
      sku: 'ELE-014',
      categoria: 'Eletrônicos',
      preco: 89.9,
      quantidade: 0,
      estoqueMinimo: 5,
      descricao: 'Mouse óptico sem fio com conexão USB e autonomia de 12 meses.',
      criadoEm: horasAtras(680),
      atualizadoEm: horasAtras(3),
    },
    {
      id: '3',
      nome: 'Caderno universitário 200 fls',
      sku: 'PAP-032',
      categoria: 'Papelaria',
      preco: 18.5,
      quantidade: 7,
      estoqueMinimo: 8,
      descricao: 'Caderno espiral capa dura, 10 matérias, folhas pautadas.',
      criadoEm: horasAtras(600),
      atualizadoEm: horasAtras(26),
    },
    {
      id: '4',
      nome: 'Teclado mecânico TKL',
      sku: 'ELE-021',
      categoria: 'Eletrônicos',
      preco: 329.0,
      quantidade: 14,
      estoqueMinimo: 4,
      descricao: 'Teclado mecânico tenkeyless com switches táteis e iluminação branca.',
      criadoEm: horasAtras(540),
      atualizadoEm: horasAtras(30),
    },
    {
      id: '5',
      nome: 'Detergente neutro 5L',
      sku: 'LIM-008',
      categoria: 'Limpeza',
      preco: 32.0,
      quantidade: 26,
      estoqueMinimo: 10,
      descricao: 'Galão de detergente neutro concentrado para uso profissional.',
      criadoEm: horasAtras(500),
      atualizadoEm: horasAtras(49),
    },
    {
      id: '6',
      nome: 'Álcool em gel 70% 1L',
      sku: 'LIM-011',
      categoria: 'Limpeza',
      preco: 15.75,
      quantidade: 3,
      estoqueMinimo: 12,
      descricao: 'Álcool em gel 70% com válvula pump, frasco de 1 litro.',
      criadoEm: horasAtras(460),
      atualizadoEm: horasAtras(7),
    },
    {
      id: '7',
      nome: 'Caneta esferográfica azul (cx. 12)',
      sku: 'PAP-009',
      categoria: 'Papelaria',
      preco: 22.0,
      quantidade: 41,
      estoqueMinimo: 10,
      descricao: 'Caixa com 12 canetas esferográficas azuis, ponta 1,0 mm.',
      criadoEm: horasAtras(430),
      atualizadoEm: horasAtras(72),
    },
    {
      id: '8',
      nome: 'Barra de cereal integral (cx. 24)',
      sku: 'ALI-017',
      categoria: 'Alimentos',
      preco: 46.8,
      quantidade: 18,
      estoqueMinimo: 6,
      descricao: 'Caixa com 24 barras de cereal integral sabor aveia e mel.',
      criadoEm: horasAtras(380),
      atualizadoEm: horasAtras(96),
    },
  ]

  const movimentacoes: Movimentacao[] = [
    {
      id: '1',
      produtoId: '2',
      produtoNome: 'Mouse sem fio M220',
      tipo: 'saida',
      quantidade: 5,
      motivo: 'Venda',
      data: horasAtras(3),
      estoqueApos: 0,
    },
    {
      id: '2',
      produtoId: '1',
      produtoNome: 'Café Torrado 450g',
      tipo: 'saida',
      quantidade: 3,
      motivo: 'Venda',
      data: horasAtras(5),
      estoqueApos: 4,
    },
    {
      id: '3',
      produtoId: '6',
      produtoNome: 'Álcool em gel 70% 1L',
      tipo: 'saida',
      quantidade: 4,
      motivo: 'Uso interno',
      data: horasAtras(7),
      estoqueApos: 3,
    },
    {
      id: '4',
      produtoId: '3',
      produtoNome: 'Caderno universitário 200 fls',
      tipo: 'saida',
      quantidade: 5,
      motivo: 'Venda',
      data: horasAtras(26),
      estoqueApos: 7,
    },
    {
      id: '5',
      produtoId: '4',
      produtoNome: 'Teclado mecânico TKL',
      tipo: 'saida',
      quantidade: 2,
      motivo: 'Venda',
      data: horasAtras(30),
      estoqueApos: 14,
    },
    {
      id: '6',
      produtoId: '5',
      produtoNome: 'Detergente neutro 5L',
      tipo: 'entrada',
      quantidade: 12,
      motivo: 'Compra de fornecedor',
      data: horasAtras(49),
      estoqueApos: 26,
    },
    {
      id: '7',
      produtoId: '7',
      produtoNome: 'Caneta esferográfica azul (cx. 12)',
      tipo: 'entrada',
      quantidade: 24,
      motivo: 'Compra de fornecedor',
      data: horasAtras(72),
      estoqueApos: 41,
    },
    {
      id: '8',
      produtoId: '8',
      produtoNome: 'Barra de cereal integral (cx. 24)',
      tipo: 'entrada',
      quantidade: 10,
      motivo: 'Compra de fornecedor',
      data: horasAtras(96),
      estoqueApos: 18,
    },
  ]

  return {
    produtos,
    movimentacoes,
    categorias: ['Alimentos', 'Eletrônicos', 'Limpeza', 'Papelaria'],
  }
}

function copiar<T>(valor: T): T {
  return JSON.parse(JSON.stringify(valor)) as T
}

function atraso(ms = 260): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function lerBanco(): BancoMock {
  const semente = bancoInicial()
  try {
    const bruto = window.localStorage.getItem(CHAVE_DB)
    if (!bruto) {
      window.localStorage.setItem(CHAVE_DB, JSON.stringify(semente))
      return semente
    }
    const dados = JSON.parse(bruto) as Partial<BancoMock>
    if (!dados || !Array.isArray(dados.produtos) || !Array.isArray(dados.movimentacoes)) {
      window.localStorage.setItem(CHAVE_DB, JSON.stringify(semente))
      return semente
    }
    return {
      produtos: dados.produtos,
      movimentacoes: dados.movimentacoes,
      categorias: Array.isArray(dados.categorias) ? dados.categorias : semente.categorias,
    }
  } catch {
    return semente
  }
}

function salvarBanco(banco: BancoMock): void {
  try {
    window.localStorage.setItem(CHAVE_DB, JSON.stringify(banco))
  } catch {
    // Sem persistência disponível: o mock continua em memória durante a sessão.
  }
}

function validarPayload(payload: ProdutoPayload): string | null {
  const nome = (payload.nome || '').trim()
  const sku = (payload.sku || '').trim()
  const categoria = (payload.categoria || '').trim()

  if (nome.length < 2) return 'Informe o nome do produto (mínimo de 2 caracteres).'
  if (!sku) return 'Informe o SKU do produto.'
  if (!categoria) return 'Informe a categoria do produto.'
  if (!Number.isFinite(payload.preco) || payload.preco < 0) return 'Informe um preço válido (maior ou igual a zero).'
  if (!Number.isInteger(payload.estoqueMinimo) || payload.estoqueMinimo < 0) {
    return 'O estoque mínimo deve ser um número inteiro maior ou igual a zero.'
  }
  if (
    payload.quantidadeInicial !== undefined &&
    (!Number.isInteger(payload.quantidadeInicial) || payload.quantidadeInicial < 0)
  ) {
    return 'A quantidade inicial deve ser um número inteiro maior ou igual a zero.'
  }
  return null
}

function skuDuplicado(banco: BancoMock, sku: string, ignorarId?: string): boolean {
  const alvo = sku.trim().toLowerCase()
  return banco.produtos.some((produto) => produto.id !== ignorarId && produto.sku.trim().toLowerCase() === alvo)
}

function proximoId(itens: Array<{ id: string }>): string {
  const maior = itens.reduce((maximo, item) => {
    const valor = Number.parseInt(item.id, 10)
    return Number.isFinite(valor) && valor > maximo ? valor : maximo
  }, 0)
  return String(maior + 1)
}

function garantirCategoria(banco: BancoMock, categoria: string): void {
  const limpa = categoria.trim()
  if (limpa && !banco.categorias.some((item) => item.toLowerCase() === limpa.toLowerCase())) {
    banco.categorias.push(limpa)
    banco.categorias.sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }
}

export async function mockListarProdutos(): Promise<Produto[]> {
  await atraso()
  return copiar(lerBanco().produtos)
}

export async function mockCriarProduto(payload: ProdutoPayload): Promise<Produto> {
  await atraso(380)
  const banco = lerBanco()
  const erro = validarPayload(payload)
  if (erro) throw new ApiError(erro, 400)
  if (skuDuplicado(banco, payload.sku)) {
    throw new ApiError(`Já existe um produto com o SKU "${payload.sku.trim().toUpperCase()}".`, 409)
  }

  const agora = new Date().toISOString()
  const quantidadeInicial = payload.quantidadeInicial ?? 0
  const produto: Produto = {
    id: proximoId(banco.produtos),
    nome: payload.nome.trim(),
    sku: payload.sku.trim().toUpperCase(),
    categoria: payload.categoria.trim(),
    preco: Number(payload.preco.toFixed(2)),
    quantidade: quantidadeInicial,
    estoqueMinimo: payload.estoqueMinimo,
    descricao: (payload.descricao || '').trim(),
    criadoEm: agora,
    atualizadoEm: agora,
  }

  banco.produtos.push(produto)
  garantirCategoria(banco, produto.categoria)

  if (quantidadeInicial > 0) {
    banco.movimentacoes.push({
      id: proximoId(banco.movimentacoes),
      produtoId: produto.id,
      produtoNome: produto.nome,
      tipo: 'entrada',
      quantidade: quantidadeInicial,
      motivo: 'Estoque inicial',
      data: agora,
      estoqueApos: quantidadeInicial,
    })
  }

  salvarBanco(banco)
  return copiar(produto)
}

export async function mockAtualizarProduto(id: string, payload: ProdutoPayload): Promise<Produto> {
  await atraso(380)
  const banco = lerBanco()
  const indice = banco.produtos.findIndex((produto) => produto.id === String(id))
  if (indice < 0) throw new ApiError('Produto não encontrado.', 404)

  const erro = validarPayload(payload)
  if (erro) throw new ApiError(erro, 400)
  if (skuDuplicado(banco, payload.sku, String(id))) {
    throw new ApiError(`Já existe um produto com o SKU "${payload.sku.trim().toUpperCase()}".`, 409)
  }

  const atual = banco.produtos[indice]
  const atualizado: Produto = {
    ...atual,
    nome: payload.nome.trim(),
    sku: payload.sku.trim().toUpperCase(),
    categoria: payload.categoria.trim(),
    preco: Number(payload.preco.toFixed(2)),
    estoqueMinimo: payload.estoqueMinimo,
    descricao: (payload.descricao || '').trim(),
    atualizadoEm: new Date().toISOString(),
  }

  banco.produtos[indice] = atualizado
  garantirCategoria(banco, atualizado.categoria)
  salvarBanco(banco)
  return copiar(atualizado)
}

export async function mockExcluirProduto(id: string): Promise<null> {
  await atraso(320)
  const banco = lerBanco()
  const indice = banco.produtos.findIndex((produto) => produto.id === String(id))
  if (indice < 0) throw new ApiError('Produto não encontrado.', 404)
  banco.produtos.splice(indice, 1)
  salvarBanco(banco)
  return null
}

export async function mockRegistrarMovimentacao(
  produtoId: string,
  payload: MovimentacaoPayload,
): Promise<Movimentacao> {
  await atraso(400)
  const banco = lerBanco()
  const produto = banco.produtos.find((item) => item.id === String(produtoId))
  if (!produto) throw new ApiError('Produto não encontrado.', 404)
  if (payload.tipo !== 'entrada' && payload.tipo !== 'saida') {
    throw new ApiError('Tipo de movimentação inválido.', 400)
  }
  if (!Number.isInteger(payload.quantidade) || payload.quantidade < 1) {
    throw new ApiError('A quantidade deve ser um número inteiro maior que zero.', 400)
  }
  const motivo = (payload.motivo || '').trim()
  if (motivo.length < 2) throw new ApiError('Informe o motivo da movimentação.', 400)

  if (payload.tipo === 'saida' && payload.quantidade > produto.quantidade) {
    throw new ApiError(
      `Estoque insuficiente: há apenas ${produto.quantidade} unidade(s) de "${produto.nome}" disponíveis para saída.`,
      409,
    )
  }

  const agora = new Date().toISOString()
  produto.quantidade += payload.tipo === 'entrada' ? payload.quantidade : -payload.quantidade
  produto.atualizadoEm = agora

  const movimentacao: Movimentacao = {
    id: proximoId(banco.movimentacoes),
    produtoId: produto.id,
    produtoNome: produto.nome,
    tipo: payload.tipo,
    quantidade: payload.quantidade,
    motivo,
    data: agora,
    estoqueApos: produto.quantidade,
  }

  banco.movimentacoes.push(movimentacao)
  salvarBanco(banco)
  return copiar(movimentacao)
}

export async function mockListarMovimentacoes(): Promise<Movimentacao[]> {
  await atraso(220)
  const banco = lerBanco()
  return copiar(
    [...banco.movimentacoes].sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime()),
  )
}

export async function mockListarAlertas(): Promise<AlertaEstoque[]> {
  await atraso(200)
  const banco = lerBanco()
  return copiar(
    banco.produtos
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
      .sort(
        (a, b) =>
          a.quantidadeAtual - a.estoqueMinimo - (b.quantidadeAtual - b.estoqueMinimo) ||
          a.produtoNome.localeCompare(b.produtoNome, 'pt-BR'),
      ),
  )
}

export async function mockListarCategorias(): Promise<string[]> {
  await atraso(160)
  const banco = lerBanco()
  const todas = new Set<string>(banco.categorias)
  banco.produtos.forEach((produto) => todas.add(produto.categoria))
  return Array.from(todas)
    .map((categoria) => categoria.trim())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, 'pt-BR'))
}
