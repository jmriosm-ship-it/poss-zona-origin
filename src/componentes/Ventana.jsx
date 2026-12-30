import { useRef, useState } from 'react'
import { useConfig } from '../almacen.js'

// Ventana flotante: se arrastra desde la barra de arriba. `como` permite que sea un <form>.
export default function Ventana({ titulo, clase = '', como: Caja = 'div', onCerrar, pie, children, ...resto }) {
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const agarre = useRef(null)
  const negocio = useConfig().negocio

  function mover(e) {
    if (!agarre.current) return
    setPos({ x: e.clientX - agarre.current.x, y: e.clientY - agarre.current.y })
  }

  return (
    <Caja className={'ventana ' + clase} style={{ position: 'relative', left: pos.x, top: pos.y }} {...resto}>
      <div
        className="ventana-cab"
        onPointerDown={(e) => {
          if (e.target.closest('button')) return
          agarre.current = { x: e.clientX - pos.x, y: e.clientY - pos.y }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={mover}
        onPointerUp={() => (agarre.current = null)}
      >
        <h2>{titulo}</h2>
        <span className="ventana-marca">{negocio}</span>
        <button type="button" className="ventana-x" onClick={onCerrar} aria-label="Cerrar">
          ✕
        </button>
      </div>
      <div className="ventana-cuerpo">{children}</div>
      {pie && <div className="ventana-pie">{pie}</div>}
    </Caja>
  )
}
