import { useState } from 'react'
import Ventana from '../componentes/Ventana.jsx'
import FormCompra from '../componentes/FormCompra.jsx'
import FacturaVenta from '../componentes/FacturaVenta.jsx'
import MarcarPagada from '../componentes/MarcarPagada.jsx'
import { useUsuario } from '../auth.js'
import { useCompras, registrarCompra, editarCompra, anularCompra } from '../almacen.js'
import { dinero, fechaLarga, pagadoCompra, saldoCompra } from '../utils.js'

export default function Compras({ irA }) {
  const compras = useCompras()
  const [abierto, setAbierto] = useState(false)
  const [editando, setEditando] = useState(null)
  const [pagando, setPagando] = useState(null)
  const [elegidaId, setElegidaId] = useState(null)
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [quien, setQuien] = useState('')
  const [estado, setEstado] = useState('')

  const estadoDe = (c) => (c.anulada ? 'Anulada' : saldoCompra(c) > 0 ? 'Debe' : 'Pagada')
  const proveedores = [...new Set(compras.map((c) => c.proveedor))].sort()
  const lista = compras
    .filter((c) => {
      const dia = new Date(c.fecha).toLocaleDateString('en-CA') // AAAA-MM-DD en hora local
      return (!desde || dia >= desde) && (!hasta || dia <= hasta) && (!quien || c.proveedor === quien) && (!estado || estadoDe(c) === estado)
    })
    .sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
  const elegida = lista.find((c) => c.id === elegidaId) || lista[0] || null
  const unidades = (c) => c.items.reduce((s, i) => s + i.cantidad, 0)
  const porPagar = compras.reduce((s, c) => s + saldoCompra(c), 0)
  const viva = elegida && !elegida.anulada
  const esAdmin = useUsuario()?.rol === 'admin'

  function anular() {
    const aviso =
      '¿Anular esta compra de ' + elegida.proveedor + '?\n\nSe quita del inventario lo que sumó (' + unidades(elegida) + ' unidades) y deja de contar como deuda. Queda en el historial como anulada.' +
      (elegida.pagos.length ? '\n\nOjo: tiene pagos registrados; también dejan de contar.' : '')
    if (confirm(aviso)) anularCompra(elegida.id)
  }

  return (
    <>
      <Ventana
        clase="blanca flotante"
        titulo="Entrada de mercancía"
        onCerrar={() => irA('inicio')}
        pie={
          <>
            <button className="btn" disabled={!viva || !esAdmin} onClick={() => setEditando(elegida)}>
              Modificar
            </button>
            <button className="btn" disabled={!viva || !esAdmin} onClick={anular}>
              Anular
            </button>
            <button className="btn" disabled={!viva || !saldoCompra(elegida)} onClick={() => setPagando(elegida)}>
              Marcar pagada
            </button>
            {elegida && <FacturaVenta key={elegida.id} compra={elegida} />}
            <button className="btn ventana-ultimo" onClick={() => irA('inicio')}>
              Cerrar
            </button>
            <button className="btn principal-v" onClick={() => setAbierto(true)}>
              + Nueva entrada
            </button>
          </>
        }
      >
        <div className="entrada">
          <div className="entrada-filtros">
            <label>
              <span>Fecha inicial</span>
              <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
            </label>
            <label>
              <span>Fecha final</span>
              <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
            </label>
            <label>
              <span>Proveedor</span>
              <select value={quien} onChange={(e) => setQuien(e.target.value)}>
                <option value="">Todos</option>
                {proveedores.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <label>
              <span>Pago</span>
              <select value={estado} onChange={(e) => setEstado(e.target.value)}>
                <option value="">Todos</option>
                <option>Pagada</option>
                <option>Debe</option>
                <option>Anulada</option>
              </select>
            </label>
          </div>

          <div className="entrada-tabla">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Proveedor</th>
                  <th>Unidades</th>
                  <th>Total</th>
                  <th>Pagado</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((c) => (
                  <tr key={c.id} className={c === elegida ? 'sel' : ''} style={c.anulada ? { opacity: 0.5 } : undefined} onClick={() => setElegidaId(c.id)}>
                    <td>{fechaLarga(c.fecha)}</td>
                    <td>
                      <strong>{c.proveedor}</strong>
                    </td>
                    <td>{unidades(c)}</td>
                    <td>
                      <strong>{dinero(c.total)}</strong>
                    </td>
                    <td>{dinero(pagadoCompra(c))}</td>
                    <td>
                      <span className={'badge ' + { Anulada: 'agotado', Debe: 'bajo', Pagada: 'ok' }[estadoDe(c)]}>
                        {estadoDe(c) === 'Debe' ? 'Debes ' + dinero(saldoCompra(c)) : estadoDe(c)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {lista.length === 0 && (
              <div className="vacio">{compras.length === 0 ? 'Todavía no hay entradas. Cuando llegue mercancía, toca «Nueva entrada».' : 'Ninguna entrada con esos filtros.'}</div>
            )}
          </div>

          <h3 className="entrada-sub">Detalle de la entrada</h3>
          <div className="entrada-tabla">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Descripción</th>
                  <th>Unid.</th>
                  <th>Costo</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {(elegida?.items || []).map((i, n) => (
                  <tr key={n}>
                    <td>
                      <strong>{i.nombre}</strong> <small className="gris">{i.detalle}</small>
                      {(i.imeis || []).length > 0 && <small className="imei-txt">{i.imeis.join(' · ')}</small>}
                    </td>
                    <td>{i.cantidad}</td>
                    <td>{dinero(i.costo)}</td>
                    <td>{dinero(i.costo * i.cantidad)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="entrada-totales">
            <span>
              {lista.length} entradas · debes en total <b>{dinero(porPagar)}</b>
            </span>
            <div>
              <span>Total entrada</span>
              <b>{dinero(elegida?.total || 0)}</b>
            </div>
          </div>
        </div>
      </Ventana>

      {pagando && <MarcarPagada compra={pagando} onCerrar={() => setPagando(null)} />}

      {editando && (
        <FormCompra
          compra={editando}
          onGuardar={(datos) => {
            editarCompra(editando.id, datos)
            setEditando(null)
          }}
          onCerrar={() => setEditando(null)}
        />
      )}

      {abierto && (
        <FormCompra
          onGuardar={(datos) => {
            registrarCompra(datos)
            setAbierto(false)
          }}
          onCerrar={() => setAbierto(false)}
        />
      )}
    </>
  )
}
