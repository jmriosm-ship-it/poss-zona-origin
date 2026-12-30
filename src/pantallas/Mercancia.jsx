import { useState } from 'react'
import Ventana from '../componentes/Ventana.jsx'
import { useProductos, useMercancia, moverMercancia } from '../almacen.js'
import { fechaHora, normalizarSerial, serialValido } from '../utils.js'

// Entradas y salidas de inventario que no son venta ni compra, siempre con motivo
export default function Mercancia({ irA }) {
  const productos = useProductos()
  const historial = useMercancia()
  const [tipo, setTipo] = useState('salida')
  const [productoId, setProductoId] = useState('')
  const [varianteId, setVarianteId] = useState('')
  const [cantidad, setCantidad] = useState('1')
  const [series, setSeries] = useState('') // IMEI / seriales, separados por espacio o salto de línea
  const [motivo, setMotivo] = useState('')
  const [aviso, setAviso] = useState('')

  const producto = productos.find((p) => p.id === productoId)
  const variante = producto?.variantes.find((v) => v.id === varianteId) || producto?.variantes[0]
  const porImei = Boolean(producto?.porImei)
  const imeis = porImei ? [...new Set(series.split(/[\s,;]+/).map(normalizarSerial).filter(Boolean))] : []
  const n = porImei ? imeis.length : Math.round(Number(cantidad))
  const registrados = new Set(productos.flatMap((p) => p.variantes.flatMap((v) => v.imeis || [])))

  let error = ''
  if (variante && porImei && tipo === 'entrada') {
    if (imeis.some((s) => !serialValido(s))) error = 'Hay un IMEI / serial mal escrito.'
    else if (imeis.some((s) => registrados.has(s))) error = 'Ese IMEI / serial ya está en el inventario.'
  }
  if (variante && porImei && tipo === 'salida' && imeis.some((s) => !(variante.imeis || []).includes(s))) error = 'Ese IMEI no está en este producto.'
  if (variante && !porImei && tipo === 'salida' && n > variante.stock) error = 'Solo hay ' + variante.stock + '.'
  const valido = variante && n > 0 && motivo.trim() && !error

  function guardar(e) {
    e.preventDefault()
    if (!valido) return
    const nombre = [producto.nombre, variante.talla, variante.color].filter(Boolean).join(' ')
    moverMercancia({ tipo, productoId: producto.id, varianteId: variante.id, nombre, cantidad: n, imeis, motivo: motivo.trim() })
    setAviso('Guardado: ' + (tipo === 'entrada' ? 'entraron ' : 'salieron ') + n + ' ' + nombre + '.')
    setCantidad('1')
    setSeries('')
    setMotivo('')
  }

  return (
    <Ventana
      clase="blanca flotante"
      titulo="Entradas y salidas"
      onCerrar={() => irA('inicio')}
      pie={
        <button className="btn ventana-ultimo" onClick={() => irA('inicio')}>
          Cerrar
        </button>
      }
    >
      <div className="entrada">
        <div className="mov-tipo">
          {[['salida', '− Salida'], ['entrada', '+ Entrada']].map(([k, t]) => (
            <button type="button" key={k} className={tipo === k ? 'activo' : ''} onClick={() => (setTipo(k), setAviso(''))}>
              {t}
            </button>
          ))}
        </div>

        <form className="mov-form" onSubmit={guardar}>
          <label>
            <span>Producto</span>
            <select value={productoId} onChange={(e) => (setProductoId(e.target.value), setVarianteId(''), setSeries(''), setAviso(''))}>
              <option value="">— Elige —</option>
              {productos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Variante</span>
            <select value={variante?.id || ''} onChange={(e) => (setVarianteId(e.target.value), setSeries(''))} disabled={!producto}>
              {producto?.variantes.map((v) => (
                <option key={v.id} value={v.id}>
                  {[v.talla, v.color].filter(Boolean).join(' ') || 'Única'} · hay {v.stock}
                </option>
              ))}
            </select>
          </label>
          {porImei ? (
            <label>
              <span>IMEI / seriales (uno por línea)</span>
              <textarea rows="2" value={series} onChange={(e) => setSeries(e.target.value)} />
            </label>
          ) : (
            <label>
              <span>Cantidad</span>
              <input type="number" min="1" value={cantidad} onChange={(e) => setCantidad(e.target.value)} />
            </label>
          )}
          <label>
            <span>Motivo</span>
            <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej. se dañó, regalo, conteo" />
          </label>
          <button type="submit" className="mov-registrar" disabled={!valido}>
            Registrar {tipo}
          </button>
        </form>
        {error && <p className="error">{error}</p>}
        {aviso && <p className="gris">{aviso}</p>}

        <h3 className="entrada-sub">Movimientos</h3>
        <div className="entrada-tabla larga">
          <table className="tabla">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Tipo</th>
                <th>Producto</th>
                <th>Cant.</th>
                <th>Motivo</th>
                <th>Quién</th>
              </tr>
            </thead>
            <tbody>
              {historial.slice(0, 200).map((m) => (
                <tr key={m.id}>
                  <td>{fechaHora(m.fecha)}</td>
                  <td>
                    <span className={'badge ' + (m.tipo === 'entrada' ? 'ok' : 'bajo')}>{m.tipo === 'entrada' ? 'Entrada' : 'Salida'}</span>
                  </td>
                  <td>
                    <strong>{m.nombre}</strong>
                    {m.imeis?.length > 0 && <small className="gris">{m.imeis.join(', ')}</small>}
                  </td>
                  <td>{m.cantidad}</td>
                  <td>{m.motivo}</td>
                  <td>{m.usuario || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {historial.length === 0 && <div className="vacio">Todavía no hay entradas ni salidas.</div>}
        </div>
      </div>
    </Ventana>
  )
}
