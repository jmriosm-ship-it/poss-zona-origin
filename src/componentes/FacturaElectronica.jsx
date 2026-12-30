import { useState } from 'react'
import { guardarFacturaElectronica } from '../almacen.js'
import { dinero, etiquetaVenta, fechaHora } from '../utils.js'

// Datos que pide la factura electrónica. Por ahora solo se guardan en la venta: todavía no se envía nada a la DIAN.
function Datos({ venta, onCerrar }) {
  const antes = venta.facturaElectronica
  const [d, setD] = useState(
    antes || { tipoDoc: 'CC', documento: venta.clienteCedula || '', nombre: venta.clienteNombre || '', correo: '', telefono: '' },
  )
  const pon = (k) => (e) => setD({ ...d, [k]: e.target.value })
  const listo = d.documento.trim() && d.nombre.trim() && /^\S+@\S+\.\S+$/.test(d.correo.trim())

  function guardar(e) {
    e.preventDefault()
    if (!listo) return
    guardarFacturaElectronica(venta.id, { ...d, documento: d.documento.trim(), nombre: d.nombre.trim(), correo: d.correo.trim(), estado: antes?.estado || 'pendiente' })
    onCerrar()
  }

  return (
    <div className="fondo-modal" onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}>
      <form className="modal" onSubmit={guardar}>
        <div className="panel-cabeza">
          <div>
            <h2>Factura electrónica</h2>
            <p className="sub">
              Venta {etiquetaVenta(venta)} · {dinero(venta.total)}
            </p>
          </div>
          <button type="button" className="boton-icono" onClick={onCerrar} aria-label="Cerrar">
            ✕
          </button>
        </div>
        <label>
          <span>Tipo de documento</span>
          <select value={d.tipoDoc} onChange={pon('tipoDoc')}>
            <option value="CC">Cédula</option>
            <option value="NIT">NIT</option>
            <option value="CE">Cédula de extranjería</option>
            <option value="PAS">Pasaporte</option>
          </select>
        </label>
        <label>
          <span>Número de documento</span>
          <input value={d.documento} onChange={pon('documento')} />
        </label>
        <label>
          <span>Nombre o razón social</span>
          <input value={d.nombre} onChange={pon('nombre')} />
        </label>
        <label>
          <span>Correo (ahí le llega la factura)</span>
          <input type="email" value={d.correo} onChange={pon('correo')} />
        </label>
        <label>
          <span>Teléfono (opcional)</span>
          <input value={d.telefono} onChange={pon('telefono')} />
        </label>
        <button type="submit" className="btn oscuro" disabled={!listo}>
          Guardar datos
        </button>
      </form>
    </div>
  )
}

export default function FacturaElectronica({ ventas }) {
  const [pedirId, setPedirId] = useState(null)
  const venta = ventas.find((v) => v.id === pedirId)

  return (
    <>
      <p className="aviso-legal">
        <strong>Todavía no se envía a la DIAN.</strong> Aquí quedan guardados los datos del cliente que pide factura electrónica, para mandarla cuando se conecte el proveedor.
      </p>
      {ventas.length === 0 ? (
        <div className="vacio">No hay ventas.</div>
      ) : (
        <table className="tabla">
          <thead>
            <tr>
              <th>Recibo</th>
              <th>Fecha</th>
              <th>Cliente</th>
              <th>Total</th>
              <th>Factura electrónica</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {ventas.map((v) => {
              const fe = v.facturaElectronica
              return (
                <tr key={v.id}>
                  <td>
                    <strong>{etiquetaVenta(v)}</strong>
                  </td>
                  <td>{fechaHora(v.fecha)}</td>
                  <td>
                    {fe?.nombre || v.clienteNombre || 'Mostrador'}
                    {fe && <small className="gris">{fe.correo}</small>}
                  </td>
                  <td>{dinero(v.total)}</td>
                  <td>
                    {!fe ? <span className="gris">—</span> : <span className={'badge ' + (fe.estado === 'enviada' ? 'ok' : 'bajo')}>{fe.estado === 'enviada' ? 'Enviada' : 'Por enviar'}</span>}
                  </td>
                  <td className="acciones">
                    <button className="enlace" onClick={() => setPedirId(v.id)}>
                      {fe ? 'Editar datos' : 'Pedir factura'}
                    </button>
                    {fe && fe.estado !== 'enviada' && (
                      <button className="enlace" style={{ marginLeft: 10 }} onClick={() => confirm('¿Ya le mandaste la factura electrónica a este cliente?') && guardarFacturaElectronica(v.id, { ...fe, estado: 'enviada' })}>
                        Ya la envié
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      {venta && <Datos venta={venta} onCerrar={() => setPedirId(null)} />}
    </>
  )
}
