import { useState } from 'react'
import Ventana from '../componentes/Ventana.jsx'
import { useProductos, useClientes, useCotizaciones, useConfig, guardarCotizacion, borrarCotizacion, pedirCobro } from '../almacen.js'
import { numeroWhatsapp } from '../recordatorios.js'
import { dinero, fechaLarga, nuevoId, sumarDias, aFechaISO } from '../utils.js'

const VACIA = { cliente: '', cedula: '', telefono: '', dias: '8', items: [] }
const suma = (items) => items.reduce((s, i) => s + i.precio * i.cantidad, 0)

function enlaceWhatsapp(c, config) {
  const texto = [
    `*${config.negocio}*`,
    `Cotización ${c.numero} para ${c.cliente}`,
    '',
    ...c.items.map((i) => `• ${i.cantidad} x ${i.nombre} — ${dinero(i.precio * i.cantidad)}`),
    '',
    `*Total: ${dinero(c.total)}*`,
    `Válida hasta el ${fechaLarga(c.hasta + 'T12:00:00')}. Precios sujetos a disponibilidad.`,
  ].join('\n')
  return 'https://wa.me/' + numeroWhatsapp(c.telefono) + '?text=' + encodeURIComponent(texto)
}

export default function Cotizaciones({ irA }) {
  const productos = useProductos()
  const clientes = useClientes()
  const cotizaciones = useCotizaciones()
  const config = useConfig()
  const [ver, setVer] = useState('lista') // 'lista' | 'nueva'
  const [f, setF] = useState(VACIA)
  const [sel, setSel] = useState(null)
  const [imeis, setImeis] = useState({}) // IMEI elegidos para cobrar, por variante

  const opciones = productos.flatMap((p) => p.variantes.map((v) => ({ p, v, nombre: [p.nombre, v.talla, v.color].filter(Boolean).join(' ') })))
  const buscar = (id) => opciones.find((o) => o.v.id === id)
  const existente = clientes.find((c) => c.cedula && c.cedula === f.cedula.trim())
  const cliente = f.cliente || existente?.nombre || ''
  const poner = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const cambiar = (id, k, valor) => setF({ ...f, items: f.items.map((i) => (i.varianteId === id ? { ...i, [k]: Math.max(0, Math.round(Number(valor) || 0)) } : i)) })
  const valida = cliente.trim() && f.items.length > 0 && f.items.every((i) => i.cantidad > 0 && i.precio > 0)

  function agregar(id) {
    const o = buscar(id)
    if (!o || f.items.some((i) => i.varianteId === id)) return
    setF({ ...f, items: [...f.items, { productoId: o.p.id, varianteId: id, nombre: o.nombre, cantidad: 1, precio: o.p.precio }] })
  }

  function guardar(e) {
    e.preventDefault()
    if (!valida) return
    const c = guardarCotizacion({
      id: nuevoId(),
      cliente: cliente.trim(),
      cedula: f.cedula.trim(),
      telefono: f.telefono.trim() || existente?.whatsapp || existente?.telefono || '',
      clienteId: existente?.id || '',
      items: f.items,
      total: suma(f.items),
      hasta: sumarDias(aFechaISO(new Date()), Math.max(0, Number(f.dias) || 0)),
    })
    setF(VACIA)
    setVer('lista')
    setSel(c.id)
  }

  const abierta = cotizaciones.find((c) => c.id === sel)
  // lo que falta para poder cobrarla: existencias y, en equipos, cuál IMEI se lleva
  const lineas = (abierta?.items || []).map((i) => {
    const o = buscar(i.varianteId)
    const porImei = Boolean(o?.p.porImei)
    const elegidos = (imeis[i.varianteId] || []).filter((m) => (o?.v.imeis || []).includes(m))
    const listo = o && o.v.stock >= i.cantidad && (!porImei || elegidos.length === i.cantidad)
    return { ...i, o, porImei, elegidos, listo }
  })

  return (
    <Ventana
      clase="blanca flotante"
      titulo="Cotizaciones"
      onCerrar={() => irA('inicio')}
      pie={
        <button className="btn ventana-ultimo" onClick={() => irA('inicio')}>
          Cerrar
        </button>
      }
    >
      <div className="entrada">
        <div className="mov-tipo">
          {[['lista', 'Guardadas'], ['nueva', '+ Nueva cotización']].map(([k, t]) => (
            <button type="button" key={k} className={ver === k ? 'activo' : ''} onClick={() => setVer(k)}>
              {t}
            </button>
          ))}
        </div>

        {ver === 'nueva' ? (
          <form className="campos3" onSubmit={guardar}>
            <label>
              <span>Nombre del cliente</span>
              <input value={cliente} onChange={poner('cliente')} autoFocus />
            </label>
            <label>
              <span>Cédula (opcional)</span>
              <input value={f.cedula} onChange={poner('cedula')} />
            </label>
            <label>
              <span>WhatsApp</span>
              <input value={f.telefono} placeholder={existente?.whatsapp || existente?.telefono || ''} onChange={poner('telefono')} />
            </label>
            <label>
              <span>Agregar producto</span>
              <select value="" onChange={(e) => agregar(e.target.value)}>
                <option value="">— Elige —</option>
                {opciones.map((o) => (
                  <option key={o.v.id} value={o.v.id}>
                    {o.nombre} · {dinero(o.p.precio)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Válida por (días)</span>
              <input type="number" min="0" value={f.dias} onChange={poner('dias')} />
            </label>
            <div />
            {f.items.map((i) => (
              <div className="ancho linea-cot" key={i.varianteId}>
                <span>{i.nombre}</span>
                <input type="number" min="1" value={i.cantidad} onChange={(e) => cambiar(i.varianteId, 'cantidad', e.target.value)} aria-label="Cantidad" />
                <input type="number" min="0" value={i.precio} onChange={(e) => cambiar(i.varianteId, 'precio', e.target.value)} aria-label="Precio" />
                <b>{dinero(i.precio * i.cantidad)}</b>
                <button type="button" className="boton-icono" onClick={() => setF({ ...f, items: f.items.filter((x) => x.varianteId !== i.varianteId) })} aria-label="Quitar">
                  ✕
                </button>
              </div>
            ))}
            <div className="ancho resumen-sep">
              <span>
                Total <b>{dinero(suma(f.items))}</b>
              </span>
              <button type="submit" className="mov-registrar" disabled={!valida}>
                Guardar cotización
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="entrada-tabla larga">
              <table className="tabla">
                <thead>
                  <tr>
                    <th>N.º</th>
                    <th>Cliente</th>
                    <th>Productos</th>
                    <th>Total</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {cotizaciones.map((c) => (
                    <tr key={c.id} className={sel === c.id ? 'sel' : ''} onClick={() => (setSel(c.id), setImeis({}))}>
                      <td>{c.numero}</td>
                      <td>
                        <strong>{c.cliente}</strong>
                        <small className="gris">{c.telefono}</small>
                      </td>
                      <td>{c.items.map((i) => i.cantidad + ' × ' + i.nombre).join(', ')}</td>
                      <td>{dinero(c.total)}</td>
                      <td>{c.ventaId ? <span className="badge ok">Vendida</span> : c.hasta < aFechaISO(new Date()) ? <span className="badge bajo">Vencida</span> : 'Hasta ' + fechaLarga(c.hasta + 'T12:00:00')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {cotizaciones.length === 0 && <div className="vacio">Todavía no hay cotizaciones.</div>}
            </div>

            {abierta && (
              <>
                {!abierta.ventaId &&
                  lineas.map((l) =>
                    !l.o || l.o.v.stock < l.cantidad ? (
                      <p className="error" key={l.varianteId}>
                        No hay suficiente de {l.nombre}.
                      </p>
                    ) : l.porImei ? (
                      <div className="inline-form" key={l.varianteId}>
                        <span>
                          IMEI de {l.nombre} ({l.elegidos.length} de {l.cantidad}):
                        </span>
                        {(l.o.v.imeis || []).map((m) => (
                          <label key={m} className="casilla-acepto">
                            <input
                              type="checkbox"
                              checked={l.elegidos.includes(m)}
                              disabled={!l.elegidos.includes(m) && l.elegidos.length >= l.cantidad}
                              onChange={(e) => setImeis({ ...imeis, [l.varianteId]: e.target.checked ? [...l.elegidos, m] : l.elegidos.filter((x) => x !== m) })}
                            />
                            <span>{m}</span>
                          </label>
                        ))}
                      </div>
                    ) : null,
                  )}
                <div className="resumen-sep">
                  <span className="inline-form">
                    <a className="btn" href={enlaceWhatsapp(abierta, config)} target="_blank" rel="noreferrer">
                      WhatsApp
                    </a>
                    <button type="button" className="btn" onClick={() => confirm('¿Borrar la cotización ' + abierta.numero + '?') && (borrarCotizacion(abierta.id), setSel(null))}>
                      Borrar
                    </button>
                  </span>
                  {!abierta.ventaId && (
                    <button
                      type="button"
                      className="mov-registrar"
                      disabled={!lineas.every((l) => l.listo)}
                      onClick={() => (pedirCobro({ ...abierta, imeis }), irA('caja'))}
                    >
                      Cobrar en la Caja
                    </button>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </Ventana>
  )
}
