import { useState } from 'react'
import { useUsuario } from '../auth.js'
import FormProducto from './FormProducto.jsx'
import { useProductos, useProveedores, guardarProducto } from '../almacen.js'
import { dinero, imeiConDigitoValido, normalizarSerial, pagadoCompra, serialValido } from '../utils.js'

// Ventana para registrar una compra de mercancía
export default function FormCompra({ compra, onGuardar, onCerrar }) {
  const productos = useProductos()
  const proveedores = useProveedores()
  const editando = Boolean(compra) // si viene una compra, se edita en vez de registrar una nueva
  const [proveedor, setProveedor] = useState(compra?.proveedor || '')
  const [items, setItems] = useState(compra?.items || [])
  const [sel, setSel] = useState({ productoId: '', varianteId: '', cantidad: '1', costo: '' })
  const [imeis, setImeis] = useState([]) // equipos que llegaron (si el producto se controla por IMEI)
  const [imeiTexto, setImeiTexto] = useState('')
  const [pagado, setPagado] = useState('')
  const usuario = useUsuario()
  const puedeSacar = usuario?.rol === 'admin' || usuario?.permisos?.sacarDinero !== false
  const [medio, setMedio] = useState(puedeSacar ? 'Efectivo' : 'Transferencia')
  const [error, setError] = useState('')
  const [creando, setCreando] = useState(false) // crear un producto sin salir de la compra

  const producto = productos.find((p) => p.id === sel.productoId)
  const total = items.reduce((s, i) => s + i.costo * i.cantidad, 0)

  function elegirProducto(id) {
    const p = productos.find((x) => x.id === id)
    setSel({ productoId: id, varianteId: p?.variantes[0]?.id || '', cantidad: '1', costo: p ? String(p.costo || '') : '' })
    setImeis([])
  }

  // IMEI ya registrados en el inventario o ya agregados a esta compra
  const ocupados = new Set([
    ...productos.flatMap((p) => p.variantes.flatMap((v) => (v.imeis || []).filter((m) => !(compra?.items || []).some((i) => (i.imeis || []).includes(m))))),
    ...items.flatMap((i) => i.imeis || []),
    ...imeis,
  ])

  function agregarImei() {
    const s = normalizarSerial(imeiTexto)
    if (!s) return
    if (!serialValido(s)) return setError('Debe tener entre 8 y 17 letras o números (un IMEI tiene 15 dígitos).')
    if (ocupados.has(s)) return setError('Ese IMEI / serial ya está registrado.')
    if (!imeiConDigitoValido(s) && !confirm('Este IMEI no parece válido (falla el dígito de control). ¿Agregarlo igual?')) return
    setImeis([...imeis, s])
    setImeiTexto('')
    setError('')
  }

  function agregar() {
    const variante = producto?.variantes.find((v) => v.id === sel.varianteId)
    const porImei = Boolean(producto?.porImei)
    const cantidad = porImei ? imeis.length : Math.round(Number(sel.cantidad))
    if (!variante || !(cantidad > 0)) return setError(porImei ? 'Agrega al menos un IMEI / serial.' : 'Elige el producto, la variante y una cantidad mayor a 0.')
    if (sel.costo === '' || !(Number(sel.costo) >= 0)) return setError('Escribe el costo por unidad.')
    setError('')
    setItems([
      ...items,
      {
        productoId: producto.id,
        varianteId: variante.id,
        nombre: producto.nombre,
        detalle: [variante.talla, variante.color].filter(Boolean).join(' '),
        cantidad,
        costo: Number(sel.costo),
        ...(porImei ? { imeis } : {}),
      },
    ])
    setSel({ productoId: '', varianteId: '', cantidad: '1', costo: '' })
    setImeis([])
  }

  // el producto nuevo queda elegido, listo para poner cuántos llegaron
  function creado(p) {
    guardarProducto(p)
    setSel({ productoId: p.id, varianteId: p.variantes[0]?.id || '', cantidad: '1', costo: String(p.costo || '') })
    setImeis([])
    setError('')
    setCreando(false)
  }

  function guardar(e) {
    e.preventDefault()
    if (!proveedor.trim()) return setError('Escribe el proveedor.')
    if (items.length === 0) return setError('Agrega al menos una unidad a la compra.')
    if (editando) {
      if (total < pagadoCompra(compra)) return setError("Ya se pagaron " + dinero(pagadoCompra(compra)) + ", más que el nuevo total.")
      return onGuardar({ proveedor: proveedor.trim(), items, total })
    }
    const abono = Number(pagado) || 0
    if (abono > total) return setError('Lo pagado no puede ser mayor al total.')
    onGuardar({ proveedor: proveedor.trim(), items, total, pagado: abono, medio })
  }

  return (
    <>
    <div className="fondo-modal" onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}>
      <form className="modal" onSubmit={guardar}>
        <div className="panel-cabeza">
          <h2>{editando ? 'Editar compra' : 'Registrar compra'}</h2>
          <button type="button" className="boton-icono" onClick={onCerrar} aria-label="Cerrar">
            ✕
          </button>
        </div>

        <div className="campos">
          <label className="ancho">
            <span>Proveedor</span>
            <input list="proveedores" value={proveedor} onChange={(e) => setProveedor(e.target.value)} placeholder="Nombre del proveedor" autoFocus />
          <datalist id="proveedores">
            {proveedores.map((p) => (
              <option key={p.id} value={p.nombre} />
            ))}
          </datalist>
          </label>
        </div>

        <h3 className="sub-titulo">Unidades que llegaron</h3>
        {productos.length === 0 ? (
          <div className="vacio">Todavía no hay productos. Toca «Crear producto» aquí abajo.</div>
        ) : (
          <div className="compra-fila">
            <select value={sel.productoId} onChange={(e) => elegirProducto(e.target.value)}>
              <option value="">Producto…</option>
              {productos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
            <select value={sel.varianteId} onChange={(e) => setSel({ ...sel, varianteId: e.target.value })} disabled={!producto}>
              {(producto?.variantes || []).map((v) => (
                <option key={v.id} value={v.id}>
                  {[v.talla, v.color].filter(Boolean).join(' ') || 'Única'}
                </option>
              ))}
            </select>
            {producto?.porImei ? (
              <span className="gris centrado">{imeis.length} IMEI</span>
            ) : (
              <input type="number" min="1" placeholder="Cant." value={sel.cantidad} onChange={(e) => setSel({ ...sel, cantidad: e.target.value })} />
            )}
            <input type="number" min="0" placeholder="Costo c/u" value={sel.costo} onChange={(e) => setSel({ ...sel, costo: e.target.value })} />
            <button type="button" className="btn chico" onClick={agregar}>
              Agregar
            </button>
          </div>
        )}
        {producto?.porImei && (
          <div className="imeis" style={{ marginTop: 8 }}>
            <div className="inline-form">
              <input
                placeholder="Escanea o escribe cada IMEI / serial y da Enter"
                value={imeiTexto}
                onChange={(e) => setImeiTexto(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    agregarImei()
                  }
                }}
              />
              <button type="button" className="btn chico" onClick={agregarImei}>
                Agregar IMEI
              </button>
            </div>
            {imeis.length > 0 && (
              <div className="chips">
                {imeis.map((m) => (
                  <span className="chip" key={m}>
                    {m}{' '}
                    <button type="button" className="chip-x" onClick={() => setImeis(imeis.filter((x) => x !== m))} aria-label={`Quitar ${m}`}>
                      ✕
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {items.length > 0 && (
          <table className="tabla" style={{ marginTop: 12 }}>
            <thead>
              <tr>
                <th>Unidad</th>
                <th>Cant.</th>
                <th>Costo</th>
                <th>Subtotal</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((i, n) => (
                <tr key={n}>
                  <td>
                    <strong>{i.nombre}</strong>
                    <small className="gris">{i.detalle}</small>
                    {(i.imeis || []).length > 0 && <small className="imei-txt">{i.imeis.join(' · ')}</small>}
                  </td>
                  <td>{i.cantidad}</td>
                  <td>{dinero(i.costo)}</td>
                  <td>{dinero(i.costo * i.cantidad)}</td>
                  <td className="acciones">
                    <button type="button" className="boton-icono" onClick={() => setItems(items.filter((_, k) => k !== n))} aria-label="Quitar">
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <div className="total-grande" style={{ marginTop: 16 }}>
          <span>Total de la compra</span>
          <strong>{dinero(total)}</strong>
        </div>

        {editando ? (
          <p className="gris">
            Pagado hasta ahora: {dinero(pagadoCompra(compra))}. Los pagos no cambian al editar; los nuevos se registran en Deudas → Por pagar.
          </p>
        ) : (
        <div className="inline-form">
          <span className="gris">Pagado ahora</span>
          <input type="number" min="0" placeholder="0" value={pagado} onChange={(e) => setPagado(e.target.value)} />
          <select value={medio} onChange={(e) => setMedio(e.target.value)}>
            {puedeSacar && <option>Efectivo</option>}
            <option>Transferencia</option>
          </select>
          <button type="button" className="btn chico" onClick={() => setPagado(String(total))}>
            Pagar todo
          </button>
        </div>
        )}
        {!editando && <p className="gris">Lo que no pagues ahora queda como deuda con el proveedor ({dinero(Math.max(0, total - (Number(pagado) || 0)))}).</p>}

        {error && <p className="error">{error}</p>}

        <div className="modal-pie">
          <button type="button" className="btn" onClick={onCerrar}>
            Cancelar
          </button>
          <button type="button" className="btn" onClick={() => setCreando(true)}>
            + Crear producto
          </button>
          <button type="submit" className="btn oscuro">
            {editando ? "Guardar cambios" : "Guardar compra"}
          </button>
        </div>
      </form>
    </div>
    {creando && <FormProducto sinUnidades proveedorInicial={proveedor} onGuardar={creado} onCerrar={() => setCreando(false)} />}
    </>
  )
}
