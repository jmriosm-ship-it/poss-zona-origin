import { useState } from 'react'
import Ventana from '../componentes/Ventana.jsx'
import { useVentas, guardarReclamo } from '../almacen.js'
import { useUsuario } from '../auth.js'
import { etiquetaVenta, fechaLarga, nuevoId, vencimientoGarantia } from '../utils.js'

// Todo lo vendido con IMEI o con garantía, para buscarlo cuando el cliente vuelve
export default function Garantias({ irA }) {
  const ventas = useVentas()
  const usuario = useUsuario()
  const [texto, setTexto] = useState('')
  const [sel, setSel] = useState(null)
  const [problema, setProblema] = useState('')
  const [solucion, setSolucion] = useState({})

  const filas = ventas
    .filter((v) => v.estado !== 'anulada')
    .flatMap((v) =>
      v.items
        .filter((i) => i.garantiaDias > 0 || i.imeis?.length)
        .flatMap((i) => (i.imeis?.length ? i.imeis : ['']).map((imei) => ({ clave: v.id + i.varianteId + imei, v, i, imei }))),
    )
  const q = texto.trim().toLowerCase()
  const lista = filas
    .filter(({ v, i, imei }) => !q || [imei, i.nombre, v.clienteNombre, v.clienteCedula, v.clienteTelefono, etiquetaVenta(v)].some((x) => String(x || '').toLowerCase().includes(q)))
    .slice(0, 200)
  const reclamosDe = ({ v, i, imei }) => (v.reclamos || []).filter((r) => r.varianteId === i.varianteId && r.imei === imei)
  const vence = ({ v, i }) => (i.garantiaDias > 0 ? vencimientoGarantia(v.fecha, i.garantiaDias) : null)
  const abierta = filas.find((f) => f.clave === sel)

  function anotar(e) {
    e.preventDefault()
    if (!problema.trim()) return
    guardarReclamo(abierta.v.id, { id: nuevoId(), fecha: new Date().toISOString(), varianteId: abierta.i.varianteId, imei: abierta.imei, problema: problema.trim(), estado: 'abierto', usuario: usuario?.nombre || '' })
    setProblema('')
  }

  return (
    <Ventana
      clase="blanca flotante"
      titulo="Garantías"
      onCerrar={() => irA('inicio')}
      pie={
        <button className="btn ventana-ultimo" onClick={() => irA('inicio')}>
          Cerrar
        </button>
      }
    >
      <div className="entrada">
        <div className="campos3">
          <label className="ancho">
            <span>Buscar por IMEI, cliente, cédula, producto o número de venta</span>
            <input value={texto} onChange={(e) => setTexto(e.target.value)} autoFocus />
          </label>
        </div>
        <div className="entrada-tabla larga">
          <table className="tabla">
            <thead>
              <tr>
                <th>Venta</th>
                <th>Fecha</th>
                <th>Cliente</th>
                <th>Producto</th>
                <th>IMEI / serial</th>
                <th>Garantía</th>
                <th>Reclamos</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((f) => (
                <tr key={f.clave} className={sel === f.clave ? 'sel' : ''} onClick={() => (setSel(f.clave), setProblema(''))}>
                  <td>{etiquetaVenta(f.v)}</td>
                  <td>{fechaLarga(f.v.fecha)}</td>
                  <td>{f.v.clienteNombre || '—'}</td>
                  <td>{[f.i.nombre, f.i.detalle].filter(Boolean).join(' ')}</td>
                  <td>{f.imei || '—'}</td>
                  <td>{!vence(f) ? 'Sin garantía' : <span className={'badge ' + (vence(f) >= new Date() ? 'ok' : 'bajo')}>{(vence(f) >= new Date() ? 'Hasta ' : 'Venció ') + fechaLarga(vence(f).toISOString())}</span>}</td>
                  <td>{reclamosDe(f).length || ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {lista.length === 0 && <div className="vacio">No hay ventas con garantía que coincidan.</div>}
        </div>

        {abierta && (
          <>
            {reclamosDe(abierta).map((r) => (
              <div className="resumen-sep" key={r.id}>
                <span>
                  <b>{fechaLarga(r.fecha)}</b> {r.problema}
                  {r.estado === 'resuelto' && <span className="gris"> → {r.solucion}</span>}
                </span>
                {r.estado !== 'resuelto' && (
                  <span className="inline-form">
                    <input placeholder="¿En qué quedó?" value={solucion[r.id] || ''} onChange={(e) => setSolucion({ ...solucion, [r.id]: e.target.value })} />
                    <button type="button" className="btn" disabled={!solucion[r.id]?.trim()} onClick={() => guardarReclamo(abierta.v.id, { ...r, estado: 'resuelto', solucion: solucion[r.id].trim() })}>
                      Resuelto
                    </button>
                  </span>
                )}
              </div>
            ))}
            <form className="inline-form" onSubmit={anotar}>
              <input style={{ flex: 1 }} placeholder={'¿Qué le pasó al equipo de ' + (abierta.v.clienteNombre || 'este cliente') + '?'} value={problema} onChange={(e) => setProblema(e.target.value)} />
              <button type="submit" className="btn oscuro" disabled={!problema.trim()}>
                Anotar reclamo
              </button>
            </form>
          </>
        )}
      </div>
    </Ventana>
  )
}
