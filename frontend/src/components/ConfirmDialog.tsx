import { useEffect, useState } from 'react'
import { mensagemDeErro } from '../lib/http'
import type { Produto } from '../types'
import { IconAlertTriangle, IconLoader, IconTrash, IconX } from './Icons'

interface ConfirmDialogProps {
  produto: Produto | null
  onFechar: () => void
  onConfirmar: () => Promise<void>
}

export default function ConfirmDialog({ produto, onFechar, onConfirmar }: ConfirmDialogProps) {
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (!produto) return
    setEnviando(false)
    setErro(null)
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
  }, [produto, enviando, onFechar])

  if (!produto) return null

  async function confirmar() {
    if (enviando) return
    setEnviando(true)
    setErro(null)
    try {
      await onConfirmar()
      onFechar()
    } catch (falha) {
      setErro(mensagemDeErro(falha, 'Não foi possível excluir o produto. Tente novamente.'))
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
        className="modal modal-sm"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="titulo-confirmar-exclusao"
        aria-describedby="descricao-confirmar-exclusao"
      >
        <div className="modal-header">
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <span className="state-icon danger" style={{ width: 44, height: 44, borderRadius: 13 }}>
              <IconTrash width={20} height={20} />
            </span>
            <div>
              <h2 id="titulo-confirmar-exclusao" className="modal-title">
                Excluir produto
              </h2>
              <p id="descricao-confirmar-exclusao" className="modal-desc">
                Tem certeza de que deseja excluir <strong>{produto.nome}</strong>? Esta ação não pode ser desfeita.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onFechar}
            disabled={enviando}
            aria-label="Fechar confirmação de exclusão"
          >
            <IconX width={18} height={18} />
          </button>
        </div>

        <div className="modal-body">
          {erro ? (
            <div className="alert-banner" role="alert">
              <IconAlertTriangle width={18} height={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{erro}</span>
            </div>
          ) : (
            <div className="summary-box">
              <span>
                SKU <strong>{produto.sku || '—'}</strong>
              </span>
              <span>
                Estoque atual: <strong>{produto.quantidade} unidade(s)</strong>
              </span>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onFechar} disabled={enviando}>
            Cancelar
          </button>
          <button type="button" className="btn btn-danger" onClick={() => void confirmar()} disabled={enviando}>
            {enviando ? <IconLoader width={17} height={17} className="spin" /> : <IconTrash width={17} height={17} />}
            {enviando ? 'Excluindo...' : 'Excluir produto'}
          </button>
        </div>
      </div>
    </div>
  )
}
