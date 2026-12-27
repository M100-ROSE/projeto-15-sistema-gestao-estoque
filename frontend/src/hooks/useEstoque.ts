import { useCallback, useEffect, useState } from 'react'
import {
  atualizarProduto,
  criarProduto,
  excluirProduto,
  listarAlertas,
  listarCategorias,
  listarMovimentacoes,
  listarProdutos,
  registrarMovimentacao,
} from '../lib/api'
import { derivarAlertas, derivarCategorias } from '../lib/format'
import { mensagemDeErro } from '../lib/http'
import type {
  AlertaEstoque,
  Movimentacao,
  MovimentacaoPayload,
  Produto,
  ProdutoPayload,
} from '../types'

function enriquecerAlertas(alertas: AlertaEstoque[], produtos: Produto[]): AlertaEstoque[] {
  return alertas.map((alerta) => {
    const produto = produtos.find((item) => item.id === alerta.produtoId)
    if (!produto) return alerta
    return {
      ...alerta,
      produtoNome: alerta.produtoNome.startsWith('Produto #') || alerta.produtoNome.startsWith('Produto ')
        ? produto.nome
        : alerta.produtoNome,
      sku: alerta.sku || produto.sku,
      categoria: alerta.categoria || produto.categoria,
      quantidadeAtual: alerta.quantidadeAtual ?? produto.quantidade,
      estoqueMinimo: alerta.estoqueMinimo || produto.estoqueMinimo,
      sugestao: alerta.sugestao || Math.max(produto.estoqueMinimo * 2 - produto.quantidade, 1),
    }
  })
}

export function useEstoque() {
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [movimentacoes, setMovimentacoes] = useState<Movimentacao[]>([])
  const [alertas, setAlertas] = useState<AlertaEstoque[]>([])
  const [categorias, setCategorias] = useState<string[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  const carregar = useCallback(async (silencioso = false): Promise<void> => {
    if (!silencioso) {
      setCarregando(true)
      setErro(null)
    }

    try {
      const [resProdutos, resMovimentacoes, resAlertas, resCategorias] = await Promise.allSettled([
        listarProdutos(),
        listarMovimentacoes(),
        listarAlertas(),
        listarCategorias(),
      ])

      if (resProdutos.status === 'rejected') {
        throw resProdutos.reason
      }

      const listaProdutos = resProdutos.value.data
      setProdutos(listaProdutos)

      setMovimentacoes(resMovimentacoes.status === 'fulfilled' ? resMovimentacoes.value.data : [])

      const alertasBase =
        resAlertas.status === 'fulfilled' ? resAlertas.value.data : derivarAlertas(listaProdutos)
      setAlertas(enriquecerAlertas(alertasBase, listaProdutos))

      const categoriasApi =
        resCategorias.status === 'fulfilled' && resCategorias.value.data.length > 0
          ? resCategorias.value.data
          : []
      const todasCategorias = Array.from(
        new Set([...categoriasApi, ...derivarCategorias(listaProdutos)]),
      ).sort((a, b) => a.localeCompare(b, 'pt-BR'))
      setCategorias(todasCategorias)
    } catch (falha) {
      if (!silencioso) {
        setErro(mensagemDeErro(falha, 'Não foi possível carregar os dados do estoque. Tente novamente.'))
      }
    } finally {
      if (!silencioso) setCarregando(false)
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const recarregar = useCallback(async (): Promise<void> => {
    await carregar(false)
  }, [carregar])

  const sincronizar = useCallback(async (): Promise<void> => {
    await carregar(true)
  }, [carregar])

  const criar = useCallback(
    async (payload: ProdutoPayload): Promise<Produto> => {
      const resultado = await criarProduto(payload)
      await sincronizar()
      return resultado.data
    },
    [sincronizar],
  )

  const atualizar = useCallback(
    async (id: string, payload: ProdutoPayload): Promise<Produto> => {
      const quantidadeAtual = produtos.find((produto) => produto.id === id)?.quantidade ?? 0
      const resultado = await atualizarProduto(id, payload, quantidadeAtual)
      await sincronizar()
      return resultado.data
    },
    [produtos, sincronizar],
  )

  const excluir = useCallback(
    async (id: string): Promise<void> => {
      await excluirProduto(id)
      await sincronizar()
    },
    [sincronizar],
  )

  const movimentar = useCallback(
    async (produtoId: string, payload: MovimentacaoPayload): Promise<Movimentacao> => {
      const resultado = await registrarMovimentacao(produtoId, payload)
      await sincronizar()
      return resultado.data
    },
    [sincronizar],
  )

  return {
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
  }
}
