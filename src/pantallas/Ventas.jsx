import { useState } from 'react'
import Icono from '../componentes/Iconos.jsx'
import DetalleVenta from '../componentes/DetalleVenta.jsx'
import FiltroFechas, { rangoDe } from '../componentes/FiltroFechas.jsx'
import { useVentas, useFacturas } from '../almacen.js'
import { useUsuario } from '../auth.js'
import { aFechaISO, dinero, enRango, etiquetaVenta, netoVenta, devuelto, fechaHora, BANCOS } from '../utils.js'

// las transferencias de antes no tienen banco anotado
const bancoDe = (p) => p.banco || 'Sin banco'
const textoPago = (p) => (p.medio === 'Transferencia' && p.banco ? p.medio + ' ' + p.banco : p.medio)

function estadoVenta(v) {
  if (v.estado === 'anulada') return { clase: 'agotado', texto: 'Anulada' }
  if (devuelto(v) > 0) return { clase: 'bajo', texto: 'Con devolución' }
  return { clase: 'ok', texto: 'Completada' }
}

export default function Ventas() {
  const todas = useVentas()
  const facturas = useFacturas().filter((f) => !f.eliminada)
  const usuario = useUsuario()
  const admin = usuario?.rol === 'admin'
  const [periodo, setPeriodo] = useState('hoy')
  const [desde, setDesde] = useState(aFechaISO(new Date(new Date().getFullYear(), new Date().getMonth(), 1)))
  const [hasta, setHasta] = useState(aFechaISO(new Date()))
  const [buscar, setBuscar] = useState('')
  const [verId, setVerId] = useState(null)
  const [banco, setBanco] = useState('') // filtro por banco

  // El vendedor solo ve sus propias ventas
  const ventas = admin ? todas : todas.filter((v) => v.vendedorId === usuario?.id)
  const texto = buscar.trim()
  const q = texto.replace(/^#/, '').replace(/^0+/, '')
  const qImei = texto.toUpperCase()
  // se busca por número de venta o por IMEI / serial (útil para ver la garantía de un equipo)
  const coincide = (v) =>
    !texto || String(v.numero).includes(q) || etiquetaVenta(v).toLowerCase().includes(texto.toLowerCase()) || `${v.clienteNombre || ''} ${v.clienteCedula || ''}`.toLowerCase().includes(texto.toLowerCase()) || (texto.length >= 4 && v.items.some((i) => (i.imeis || []).some((m) => m.includes(qImei))))
  // al buscar se mira en todas las ventas, sin importar el filtro de fecha
  const rango = rangoDe(periodo, desde, hasta)
  const delFiltro = ventas.filter((v) => (texto || enRango(v.fecha, rango)) && coincide(v))

  // cuánto llegó por transferencia a cada banco (sin contar las anuladas)
  const porBanco = Object.fromEntries(BANCOS.map((b) => [b, 0])) // los de siempre salen así estén en cero
  for (const v of delFiltro) {
    if (v.estado === 'anulada') continue
    for (const p of v.pagos) if (p.medio === 'Transferencia') porBanco[bancoDe(p)] = (porBanco[bancoDe(p)] || 0) + p.valor
  }
  const lista = banco ? delFiltro.filter((v) => v.pagos.some((p) => p.medio === 'Transferencia' && bancoDe(p) === banco)) : delFiltro

  const vigentes = lista.filter((v) => v.estado !== 'anulada')
  const vendido = lista.reduce((s, v) => s + netoVenta(v), 0)
  const unidades = vigentes.reduce((s, v) => s + v.items.reduce((a, i) => a + i.cantidad, 0), 0)

  return (
    <>
      <div className="cabecera">
        <div>
          <p className="kicker">Lo que sale de la tienda</p>
          <h1 className="titulo">Ventas</h1>
          <p className="subtitulo">
            {vigentes.length} ventas · {unidades} unidades · {dinero(vendido)} netos
          </p>
        </div>
      </div>

      <div className="panel">
        <div className="filtros">
          <FiltroFechas periodo={periodo} onPeriodo={setPeriodo} desde={desde} hasta={hasta} onDesde={setDesde} onHasta={setHasta} />
          <label className="buscar">
            <Icono nombre="buscar" tam={18} />
            <input placeholder="Buscar por venta, cliente, cédula o IMEI" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
          </label>
        </div>

        <div className="bancos">
          <strong>Transferencias: {dinero(Object.values(porBanco).reduce((a, b) => a + b, 0))}</strong>
          {Object.entries(porBanco).map(([b, total]) => (
            <button type="button" key={b} className={'btn chico' + (banco === b ? ' oscuro' : '')} onClick={() => setBanco(banco === b ? '' : b)}>
              {b} · {dinero(total)}
            </button>
          ))}
        </div>

        {lista.length === 0 ? (
          <div className="vacio">{ventas.length === 0 ? 'Todavía no hay ventas. Haz la primera en Caja.' : 'No hay ventas en este filtro.'}</div>
        ) : (
          <table className="tabla">
            <thead>
              <tr>
                <th>Venta</th>
                <th>Fecha</th>
                {admin && <th>Vendedor</th>}
                <th>Unidades</th>
                <th>Pago</th>
                <th>Total</th>
                <th>Estado</th>
                <th>Factura</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {lista.map((v) => {
                const e = estadoVenta(v)
                return (
                  <tr key={v.id}>
                    <td>
                      <strong>{etiquetaVenta(v)}</strong>
                    </td>
                    <td>{fechaHora(v.fecha)}</td>
                    {admin && <td>{v.vendedorNombre || '—'}</td>}
                    <td>{v.items.reduce((a, i) => a + i.cantidad, 0)}</td>
                    <td>{v.pagos.map(textoPago).join(' + ')}</td>
                    <td>
                      <strong>{dinero(v.total)}</strong>
                      {devuelto(v) > 0 && <small className="gris">− {dinero(devuelto(v))} devuelto</small>}
                    </td>
                    <td>
                      <span className={'badge ' + e.clase}>{e.texto}</span>
                    </td>
                    <td>{facturas.filter((f) => f.ventaId === v.id).length > 0 ? <span className="badge ok">Con foto</span> : <span className="gris">—</span>}</td>
                    <td className="acciones">
                      <button className="enlace" onClick={() => setVerId(v.id)}>
                        Ver detalle
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {verId && <DetalleVenta ventaId={verId} onCerrar={() => setVerId(null)} />}
    </>
  )
}
