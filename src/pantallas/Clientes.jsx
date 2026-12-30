import { useState } from 'react'
import Ventana from '../componentes/Ventana.jsx'
import FacturasCliente from '../componentes/FacturasCliente.jsx'
import { useClientes, useVentas, useAbonos, useFacturas, guardarCliente, borrarCliente } from '../almacen.js'
import { useUsuario } from '../auth.js'
import { dinero, etiquetaVenta, fechaHora, netoVenta, nuevoId, puntosCliente, saldoCliente } from '../utils.js'
import { constanciaAutorizacion } from '../legal.js'
import { abrirVisor } from '../visor.js'

const VACIO = { nombre: '', cedula: '', telefono: '', whatsapp: '', correo: '', nota: '', autoriza: false }

export default function Clientes({ irA }) {
  const clientes = useClientes()
  const ventas = useVentas()
  const abonos = useAbonos()
  const admin = useUsuario()?.rol === 'admin'
  const [buscar, setBuscar] = useState('')
  const [editando, setEditando] = useState(null) // null, 'nuevo' o un cliente
  const [form, setForm] = useState(VACIO)
  const [elegidoId, setElegidoId] = useState(null)
  const [facturasDe, setFacturasDe] = useState(null) // { cliente, ventaId }
  const facturas = useFacturas()

  const q = buscar.trim().toLowerCase()
  const lista = clientes
    .filter((c) => !q || c.nombre.toLowerCase().includes(q) || (c.cedula || '').includes(q) || (c.telefono || '').includes(q))
    .map((c) => {
      const propias = ventas.filter((v) => v.clienteId === c.id && v.estado !== 'anulada')
      return {
        ...c,
        compras: propias.length,
        gastado: propias.reduce((s, v) => s + netoVenta(v), 0),
        puntos: puntosCliente(c.id, ventas),
        saldo: saldoCliente(c.id, ventas, abonos),
      }
    })

  function abrir(c) {
    setEditando(c)
    setForm(c === 'nuevo' ? VACIO : { ...VACIO, ...c })
  }

  function guardar(e) {
    e.preventDefault()
    if (!form.nombre.trim()) return
    // la autorización es obligatoria; si ya la había, se conserva la constancia original
    const previa = editando !== 'nuevo' ? editando.autorizacion : null
    if (!previa && !form.autoriza) return alert('Marca que el cliente autorizó el tratamiento de sus datos. Es obligatorio guardarlo con su autorización.')
    guardarCliente({
      id: editando === 'nuevo' ? nuevoId() : editando.id,
      nombre: form.nombre.trim(),
      cedula: form.cedula.trim(),
      telefono: form.telefono.trim(),
      whatsapp: (form.whatsapp || '').trim(),
      correo: form.correo.trim(),
      nota: form.nota.trim(),
      autorizacion: previa || constanciaAutorizacion(),
    })
    setEditando(null)
  }

  const elegido = lista.find((c) => c.id === elegidoId) || lista[0] || null
  const historial = elegido ? ventas.filter((v) => v.clienteId === elegido.id).sort((a, b) => new Date(b.fecha) - new Date(a.fecha)) : []

  function escribir() {
    const tel = (elegido.whatsapp || elegido.telefono || '').replace(/\D/g, '')
    if (!tel) return alert('Este cliente no tiene teléfono guardado.')
    window.open('https://wa.me/' + (tel.length === 10 ? '57' + tel : tel), '_blank')
  }

  function borrar() {
    if (elegido.saldo > 0) return alert('Este cliente tiene una deuda pendiente, no se puede borrar.')
    if (confirm(`¿Borrar a "${elegido.nombre}"? Sus ventas quedan guardadas.`)) borrarCliente(elegido.id)
  }

  return (
    <>
      <Ventana
        clase="blanca flotante"
        titulo="Clientes"
        onCerrar={() => irA('inicio')}
        pie={
          <>
            <button className="btn" disabled={!elegido} onClick={() => abrir(elegido)}>
              Editar
            </button>
            <button className="btn" disabled={!elegido} onClick={() => setFacturasDe({ cliente: elegido })}>
              Facturas ({elegido ? facturas.filter((f) => f.clienteId === elegido.id).length : 0})
            </button>
            <button className="btn" disabled={!elegido} onClick={escribir}>
              WhatsApp
            </button>
            {admin && (
              <button className="btn" disabled={!elegido} onClick={borrar}>
                Borrar
              </button>
            )}
            <button className="btn ventana-ultimo" onClick={() => irA('inicio')}>
              Cerrar
            </button>
            <button className="btn principal-v" onClick={() => abrir('nuevo')}>
              + Nuevo cliente
            </button>
          </>
        }
      >
        <div className="entrada">
          <input className="entrada-busca" placeholder="Buscar por nombre, cédula o teléfono" value={buscar} onChange={(e) => setBuscar(e.target.value)} />

          <div className="entrada-tabla">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Cédula</th>
                  <th>Teléfono</th>
                  <th>Compras</th>
                  <th>Total comprado</th>
                  <th>Puntos</th>
                  <th>Debe</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((c) => (
                  <tr key={c.id} className={c.id === elegido?.id ? 'sel' : ''} onClick={() => setElegidoId(c.id)}>
                    <td>
                      <strong>{c.nombre}</strong>
                      {!c.autorizacion && <small className="sin-autorizacion">Sin autorización de datos</small>}
                    </td>
                    <td>{c.cedula || '—'}</td>
                    <td>{c.telefono || '—'}</td>
                    <td>{c.compras}</td>
                    <td>
                      <strong>{dinero(c.gastado)}</strong>
                    </td>
                    <td>{c.puntos}</td>
                    <td>{c.saldo > 0 ? <span className="badge bajo">{dinero(c.saldo)}</span> : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {lista.length === 0 && <div className="vacio">{clientes.length === 0 ? 'Aún no hay clientes. Se crean aquí o al vender con fiado.' : 'Nadie coincide con tu búsqueda.'}</div>}
          </div>

          <h3 className="entrada-sub">{elegido ? 'Compras de ' + elegido.nombre : 'Compras'}</h3>
          <div className="entrada-tabla">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Venta</th>
                  <th>Fecha</th>
                  <th>Productos</th>
                  <th>Total</th>
                  <th>Estado</th>
                  <th>Factura</th>
                </tr>
              </thead>
              <tbody>
                {historial.map((v) => (
                  <tr key={v.id}>
                    <td>{etiquetaVenta(v)}</td>
                    <td>{fechaHora(v.fecha)}</td>
                    <td>{v.items.map((i) => `${i.cantidad} ${i.nombre}`).join(', ')}</td>
                    <td>
                      <strong>{dinero(v.total)}</strong>
                    </td>
                    <td>{v.estado === 'anulada' ? 'Anulada' : 'Completada'}</td>
                    <td>
                      <button className="enlace" onClick={() => setFacturasDe({ cliente: elegido, ventaId: v.id })}>
                        {facturas.filter((f) => f.ventaId === v.id).length ? 'Ver / agregar' : 'Agregar'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {historial.length === 0 && <div className="vacio">Este cliente todavía no tiene compras.</div>}
          </div>

          <div className="entrada-totales">
            <span>
              {lista.length} clientes · los puntos se ganan al comprar y se usan en la Caja
              {elegido?.nota ? ' · Nota: ' + elegido.nota : ''}
            </span>
          </div>
        </div>
      </Ventana>

      {editando && (
        <div className="fondo-modal">
          <Ventana
            como="form"
            clase="mixta secciones"
            titulo={editando === 'nuevo' ? 'Nuevo cliente' : 'Editar cliente'}
            onCerrar={() => setEditando(null)}
            onSubmit={guardar}
            pie={
              <>
                <button type="button" className="btn ventana-ultimo" onClick={() => setEditando(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn principal-v">
                  Guardar cliente
                </button>
              </>
            }
          >
            <div className="ventana-hoja">
              <h4>Datos del cliente</h4>
              <div className="campos">
              <label className="ancho grande">
                <span>Nombre completo *</span>
                <input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder="Ej: Andrea Martínez" required autoFocus />
              </label>
              <label>
                <span>Cédula</span>
                <input value={form.cedula} onChange={(e) => setForm({ ...form, cedula: e.target.value })} placeholder="Para créditos y garantías" />
              </label>
              <label>
                <span>Teléfono</span>
                <input value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} placeholder="300 123 4567" />
              </label>
              </div>
              <h4>Cómo contactarlo</h4>
              <div className="campos">
              <label>
                <span>WhatsApp</span>
                <input value={form.whatsapp || ''} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} placeholder={form.telefono || 'Para avisarle las cuotas'} />
              </label>
              <label>
                <span>Correo</span>
                <input value={form.correo} onChange={(e) => setForm({ ...form, correo: e.target.value })} placeholder="correo@ejemplo.com" />
              </label>
              <label className="ancho">
                <span>Nota</span>
                <input value={form.nota} onChange={(e) => setForm({ ...form, nota: e.target.value })} placeholder="Modelo favorito, gustos…" />
              </label>
              </div>
              {editando !== 'nuevo' && editando.autorizacion ? (
                <p className="autorizo">Autorizó el tratamiento de sus datos el {fechaHora(editando.autorizacion.fecha)}.</p>
              ) : (
                <label className="autorizo">
                  <input type="checkbox" checked={form.autoriza} onChange={(e) => setForm({ ...form, autoriza: e.target.checked })} />
                  <span>
                    El cliente fue informado y <strong>autorizó</strong> el tratamiento de sus datos (Ley 1581 de 2012).{' '}
                    <button type="button" className="enlace" onClick={() => abrirVisor('legal', 'clientes')}>
                      Ver texto de autorización
                    </button>
                  </span>
                </label>
              )}
            </div>
          </Ventana>
        </div>
      )}

      {facturasDe && <FacturasCliente cliente={facturasDe.cliente} ventaId={facturasDe.ventaId} onCerrar={() => setFacturasDe(null)} />}
    </>
  )
}
