import { useEffect, useState } from 'react'
import { API_URL, EVENTO_API } from '../lib/api'
import { IconAlertTriangle, IconRefresh } from './Icons'

interface EstadoApi {
  mock: boolean
  mensagem?: string
}

export default function MockBanner() {
  const [estado, setEstado] = useState<EstadoApi>({ mock: false })

  useEffect(() => {
    function aoMudarStatus(evento: Event) {
      const detalhe = (evento as CustomEvent<EstadoApi>).detail
      if (!detalhe) return
      setEstado({ mock: Boolean(detalhe.mock), mensagem: detalhe.mensagem })
    }

    window.addEventListener(EVENTO_API, aoMudarStatus as EventListener)
    return () => window.removeEventListener(EVENTO_API, aoMudarStatus as EventListener)
  }, [])

  if (!estado.mock) return null

  return (
    <div className="mock-banner" role="status" aria-live="polite">
      <div className="mock-banner-content">
        <IconAlertTriangle width={18} height={18} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>
          <strong>Modo demonstração local:</strong> a API em <code>{API_URL}</code> não respondeu. Os produtos,
          movimentações e alertas exibidos são simulados e ficam salvos apenas neste navegador.
        </span>
      </div>
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.location.reload()}>
        <IconRefresh width={15} height={15} />
        Tentar conectar novamente
      </button>
    </div>
  )
}
