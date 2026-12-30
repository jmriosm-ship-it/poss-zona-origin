import { useState } from 'react'
import Ventana from '../componentes/Ventana.jsx'
import FacturaVenta from '../componentes/FacturaVenta.jsx'
import MarcarPagada from '../componentes/MarcarPagada.jsx'
import { useProveedores, useCompras, guardarProveedor, borrarProveedor } from '../almacen.js'
import { dinero, fechaLarga, saldoCompra } from '../utils.js'

const VACIO = { nombre: '', nit: '', telefono: '', ciudad: '', nota: '' }
const clave = (n) => n.trim().toLowerCase()

// Proveedores guardados, con lo comprado y lo que se les debe (se cruza por el nombre con las compras)
export default function Proveedores({ irA }) {
  const guardados = useProveedores()
  const compras = useCompras().filter((c) => !c.anulada)
  const [buscar, setBuscar] = useState('')
  const [form, setForm] = useState(null)
  const [elegidoNombre, setElegidoNombre] = useState('')
  const [compraId, setCompraId] = useState(null)
  const [pagando, setPagando] = useState(null)

  // los nombres escritos en Compras que todavía no tienen ficha también salen
  const sinFicha = [...new Map(compras.map((c) => [clave(c.proveedor), c.proveedor])).entries()]
    .filter(([k]) => !guardados.some((p) => clave(p.nombre) === k))
    .map(([, nombre]) => ({ ...VACIO, nombre }))
  const lista = [...guardados, ...sinFicha]
    .map((p) => {
      const suyas = compras.filter((c) => clave(c.proveedor) === clave(p.nombre))
      return { ...p, compras: suyas.length, total: suyas.reduce((s, c) => s + c.total, 0), debe: suyas.reduce((s, c) => s + saldoCompra(c), 0) }
    })
    .filter((p) => (p.nombre + ' ' + p.nit).toLowerCase().includes(buscar.trim().toLowerCase()))
    .sort((a, b) => a.nombre.localeCompare(b.nombre))
  const repetido = form && guardados.some((p) => p.id !== form.id && clave(p.nombre) === clave(form.nombre))

  function guardar(e) {
    e.preventDefault()
    if (!form.nombre.trim() || repetido) return
    const { compras: _c, total: _t2, debe: _d, ...datos } = form
    guardarProveedor({ ...datos, nombre: form.nombre.trim() })
    setForm(null)
  }

  const elegido = lista.find((p) => clave(p.nombre) === clave(elegidoNombre)) || lista[0] || null
  const suyas = elegido ? compras.filter((c) => clave(c.proveedor) === clave(elegido.nombre)).sort((a, b) => new Date(b.fecha) - new Date(a.fecha)) : []
  // la compra marcada; si no se ha tocado ninguna, la deuda más vieja
  const compra = suyas.find((c) => c.id === compraId) || [...suyas].reverse().find((c) => saldoCompra(c) > 0) || suyas[0] || null

  function escribir() {
    const tel = (elegido.telefono || '').replace(/\D/g, '')
    if (!tel) return alert('Este proveedor no tiene teléfono guardado.')
    window.open('https://wa.me/' + (tel.length === 10 ? '57' + tel : tel), '_blank')
  }

  return (
    <>
      <Ventana
        clase="blanca flotante"
        titulo="Proveedores"
        onCerrar={() => irA('inicio')}
        pie={
          <>
            <button className="btn" disabled={!elegido} onClick={() => setForm(elegido)}>
              {elegido && !elegido.id ? 'Completar datos' : 'Editar'}
            </button>
            <button className="btn" disabled={!compra || !saldoCompra(compra)} onClick={() => setPagando(compra)}>
              Marcar pagada
            </button>
            <button className="btn" disabled={!elegido} onClick={escribir}>
              WhatsApp
            </button>
            <button className="btn" disabled={!elegido?.id} onClick={() => confirm('¿Borrar a "' + elegido.nombre + '"? Sus compras quedan guardadas.') && borrarProveedor(elegido.id)}>
              Borrar
            </button>
            <button className="btn ventana-ultimo" onClick={() => irA('inicio')}>
              Cerrar
            </button>
            <button className="btn principal-v" onClick={() => setForm({ ...VACIO })}>
              + Nuevo proveedor
            </button>
          </>
        }
      >
        <div className="entrada">
          <input className="entrada-busca" placeholder="Buscar por nombre o NIT" value={buscar} onChange={(e) => setBuscar(e.target.value)} />

          <div className="entrada-tabla">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Proveedor</th>
                  <th>NIT</th>
                  <th>Teléfono</th>
                  <th>Ciudad</th>
                  <th>Compras</th>
                  <th>Total comprado</th>
                  <th>Debes</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((p) => (
                  <tr
                    key={p.id || p.nombre}
                    className={p === elegido ? 'sel' : ''}
                    onClick={() => {
                      setElegidoNombre(p.nombre)
                      setCompraId(null)
                    }}
                  >
                    <td>
                      <strong>{p.nombre}</strong>
                    </td>
                    <td>{p.nit || '—'}</td>
                    <td>{p.telefono || '—'}</td>
                    <td>{p.ciudad || '—'}</td>
                    <td>{p.compras}</td>
                    <td>
                      <strong>{dinero(p.total)}</strong>
                    </td>
                    <td>{p.debe > 0 ? <span className="badge bajo">{dinero(p.debe)}</span> : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {lista.length === 0 && <div className="vacio">{buscar ? 'Nada coincide con tu búsqueda.' : 'Todavía no hay proveedores.'}</div>}
          </div>

          <h3 className="entrada-sub">{elegido ? 'Compras a ' + elegido.nombre : 'Compras'}</h3>
          <div className="entrada-tabla">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Productos</th>
                  <th>Total</th>
                  <th>Pago</th>
                  <th>Factura</th>
                </tr>
              </thead>
              <tbody>
                {suyas.map((c) => (
                  <tr key={c.id} className={c === compra ? 'sel' : ''} onClick={() => setCompraId(c.id)}>
                    <td>{fechaLarga(c.fecha)}</td>
                    <td>{c.items.map((i) => i.cantidad + ' ' + i.nombre).join(', ')}</td>
                    <td>
                      <strong>{dinero(c.total)}</strong>
                    </td>
                    <td>{saldoCompra(c) > 0 ? <span className="badge bajo">Debes {dinero(saldoCompra(c))}</span> : <span className="badge ok">Pagada</span>}</td>
                    <td>
                      <FacturaVenta compra={c} className="enlace" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {suyas.length === 0 && <div className="vacio">Todavía no le has comprado nada.</div>}
          </div>

          <div className="entrada-totales">
            <span>
              {lista.length} proveedores · debes en total <b>{dinero(lista.reduce((t, p) => t + p.debe, 0))}</b>
              {elegido?.nota ? ' · Nota: ' + elegido.nota : ''}
            </span>
          </div>
        </div>
      </Ventana>

      {pagando && <MarcarPagada compra={pagando} onCerrar={() => setPagando(null)} />}

      {form && (
        <div className="fondo-modal">
          <Ventana
            como="form"
            clase="mixta secciones"
            titulo={form.id ? 'Editar proveedor' : 'Nuevo proveedor'}
            onCerrar={() => setForm(null)}
            onSubmit={guardar}
            pie={
              <>
                {repetido && <span className="ventana-error">Ya hay un proveedor con ese nombre.</span>}
                <button type="button" className="btn ventana-ultimo" onClick={() => setForm(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn principal-v" disabled={!form.nombre.trim() || repetido}>
                  Guardar proveedor
                </button>
              </>
            }
          >
            <div className="ventana-hoja">
              <h4>Datos del proveedor</h4>
              <div className="campos">
                <label className="ancho grande">
                  <span>Nombre *</span>
                  <input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} autoFocus />
                </label>
                <label>
                  <span>NIT / Cédula</span>
                  <input value={form.nit || ''} onChange={(e) => setForm({ ...form, nit: e.target.value })} />
                </label>
                <label>
                  <span>Ciudad</span>
                  <input value={form.ciudad || ''} onChange={(e) => setForm({ ...form, ciudad: e.target.value })} />
                </label>
              </div>
              <h4>Cómo contactarlo</h4>
              <div className="campos">
                <label>
                  <span>Teléfono / WhatsApp</span>
                  <input value={form.telefono || ''} onChange={(e) => setForm({ ...form, telefono: e.target.value })} placeholder="300 123 4567" />
                </label>
                <label>
                  <span>Nota</span>
                  <input value={form.nota || ''} onChange={(e) => setForm({ ...form, nota: e.target.value })} placeholder="Qué vende, días de entrega…" />
                </label>
              </div>
            </div>
          </Ventana>
        </div>
      )}
    </>
  )
}
