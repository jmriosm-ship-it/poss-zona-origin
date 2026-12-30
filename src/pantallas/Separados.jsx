import { useState } from 'react'
import Ventana from '../componentes/Ventana.jsx'
import { useProductos, useClientes, useSeparados, useAbonos, useTurnos, guardarCliente, crearSeparado, abonarSeparado, entregarSeparado, cancelarSeparado } from '../almacen.js'
import { useUsuario } from '../auth.js'
import { useCajaActual } from '../equipo.js'
import { constanciaAutorizacion } from '../legal.js'
import { BANCOS, cajaDe, dinero, fechaLarga, nuevoId } from '../utils.js'

const MEDIOS = ['Efectivo', 'Transferencia', 'Tarjeta']
const VACIO = { cedula: '', nombre: '', telefono: '', varianteId: '', imei: '', cantidad: '1', precio: '', limite: '', abono: '' }

// Medio del abono (y banco si es transferencia)
function Medio({ valor, onCambiar }) {
  return (
    <>
      <label>
        <span>Medio</span>
        <select value={valor.medio} onChange={(e) => onCambiar({ medio: e.target.value, banco: '' })}>
          {MEDIOS.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </label>
      {valor.medio === 'Transferencia' && (
        <label>
          <span>Banco</span>
          <select value={valor.banco} onChange={(e) => onCambiar({ ...valor, banco: e.target.value })}>
            <option value="">— Elige —</option>
            {[...BANCOS, 'Otro'].map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </label>
      )}
    </>
  )
}

export default function Separados({ irA }) {
  const productos = useProductos()
  const clientes = useClientes()
  const separados = useSeparados()
  const abonos = useAbonos()
  const turnos = useTurnos()
  const caja = useCajaActual()
  const usuario = useUsuario()
  const [ver, setVer] = useState('activo') // 'activo' | 'cerrados' | 'nuevo'
  const [f, setF] = useState(VACIO)
  const [pago, setPago] = useState({ medio: 'Efectivo', banco: '' })
  const [autoriza, setAutoriza] = useState(false)
  const [sel, setSel] = useState(null) // id del separado abierto
  const [valor, setValor] = useState('')
  const [devolver, setDevolver] = useState('')
  const [aviso, setAviso] = useState('')

  const cajaAbierta = turnos.some((t) => !t.fechaCierre && cajaDe(t) === caja)
  const pagado = (id) => abonos.filter((a) => a.separadoId === id).reduce((s, a) => s + a.valor, 0)
  const listo = (m) => m.medio !== 'Transferencia' || m.banco !== ''
  const poner = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const opciones = productos.flatMap((p) => p.variantes.filter((v) => v.stock > 0).map((v) => ({ p, v })))
  const elegido = opciones.find((o) => o.v.id === f.varianteId)
  const existente = clientes.find((c) => c.cedula && c.cedula === f.cedula.trim())
  const nombre = existente ? existente.nombre : f.nombre
  const cantidad = elegido?.p.porImei ? 1 : Math.max(0, Math.round(Number(f.cantidad)))
  const total = (Number(f.precio) || 0) * cantidad
  const abono = Number(f.abono) || 0
  const valido =
    cajaAbierta && elegido && nombre.trim() && f.cedula.trim().length >= 5 && (existente?.autorizacion || autoriza) &&
    (!elegido.p.porImei || f.imei) && cantidad > 0 && cantidad <= elegido.v.stock && total > 0 && abono > 0 && abono <= total && listo(pago)

  function crear(e) {
    e.preventDefault()
    if (!valido) return
    const cliente = {
      ...(existente || { id: nuevoId() }),
      nombre: nombre.trim(),
      cedula: f.cedula.trim(),
      telefono: f.telefono.trim() || existente?.telefono || '',
      autorizacion: existente?.autorizacion || constanciaAutorizacion(),
    }
    guardarCliente(cliente)
    const { p, v } = elegido
    const item = {
      productoId: p.id,
      varianteId: v.id,
      codigo: v.codigo || '',
      nombre: p.nombre,
      categoria: p.categoria,
      condicion: p.condicion || '',
      garantiaDias: p.garantiaDias || 0,
      detalle: [v.talla, v.color].filter(Boolean).join(' '),
      precio: Number(f.precio),
      precioOriginal: p.precio,
      costo: p.costo,
      cantidad,
      ...(p.porImei ? { imeis: [f.imei] } : {}),
    }
    crearSeparado(
      { clienteId: cliente.id, clienteNombre: cliente.nombre, clienteCedula: cliente.cedula, clienteTelefono: cliente.telefono, items: [item], total, limite: f.limite },
      { ...pago, valor: abono },
    )
    setF(VACIO)
    setAutoriza(false)
    setPago({ medio: 'Efectivo', banco: '' })
    setVer('activo')
    setAviso('Producto separado para ' + cliente.nombre + '.')
  }

  const lista = separados.filter((s) => (ver === 'activo' ? s.estado === 'activo' : s.estado !== 'activo'))
  const abierto = separados.find((s) => s.id === sel && s.estado === 'activo')
  const saldo = abierto ? abierto.total - pagado(abierto.id) : 0
  const n = Number(valor) || 0

  return (
    <Ventana
      clase="blanca flotante"
      titulo="Plan separe"
      onCerrar={() => irA('inicio')}
      pie={
        <button className="btn ventana-ultimo" onClick={() => irA('inicio')}>
          Cerrar
        </button>
      }
    >
      <div className="entrada">
        <div className="mov-tipo">
          {[['activo', 'Activos'], ['cerrados', 'Entregados y cancelados'], ['nuevo', '+ Nuevo separe']].map(([k, t]) => (
            <button type="button" key={k} className={ver === k ? 'activo' : ''} onClick={() => (setVer(k), setSel(null), setAviso(''))}>
              {t}
            </button>
          ))}
        </div>
        {!cajaAbierta && <p className="error">Abre la caja primero: los abonos se cuentan en el cierre.</p>}
        {aviso && <p className="gris">{aviso}</p>}

        {ver === 'nuevo' ? (
          <form className="campos3" onSubmit={crear}>
            <label>
              <span>Cédula</span>
              <input value={f.cedula} onChange={poner('cedula')} autoFocus />
            </label>
            <label>
              <span>Nombre</span>
              <input value={nombre} readOnly={!!existente} onChange={poner('nombre')} />
            </label>
            <label>
              <span>Teléfono</span>
              <input value={f.telefono} placeholder={existente?.telefono || ''} onChange={poner('telefono')} />
            </label>
            <label>
              <span>Producto</span>
              <select
                value={f.varianteId}
                onChange={(e) => setF({ ...f, varianteId: e.target.value, imei: '', precio: String(opciones.find((o) => o.v.id === e.target.value)?.p.precio ?? '') })}
              >
                <option value="">— Elige —</option>
                {opciones.map(({ p, v }) => (
                  <option key={v.id} value={v.id}>
                    {[p.nombre, v.talla, v.color].filter(Boolean).join(' ')} · hay {v.stock}
                  </option>
                ))}
              </select>
            </label>
            {elegido?.p.porImei ? (
              <label>
                <span>IMEI / serial</span>
                <select value={f.imei} onChange={poner('imei')}>
                  <option value="">— Elige —</option>
                  {(elegido.v.imeis || []).map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
            ) : (
              <label>
                <span>Cantidad</span>
                <input type="number" min="1" value={f.cantidad} onChange={poner('cantidad')} />
              </label>
            )}
            <label>
              <span>Precio por unidad</span>
              <input type="number" min="0" value={f.precio} onChange={poner('precio')} />
            </label>
            <label>
              <span>Primer abono</span>
              <input type="number" min="0" value={f.abono} onChange={poner('abono')} />
            </label>
            <Medio valor={pago} onCambiar={setPago} />
            <label>
              <span>Fecha límite (opcional)</span>
              <input type="date" value={f.limite} onChange={poner('limite')} />
            </label>
            {!existente?.autorizacion && (
              <label className="cobro-casilla ancho">
                <input type="checkbox" checked={autoriza} onChange={(e) => setAutoriza(e.target.checked)} />
                <span>
                  El cliente <strong>autorizó</strong> guardar sus datos.
                </span>
              </label>
            )}
            <div className="ancho resumen-sep">
              <span>
                Total <b>{dinero(total)}</b> · Queda debiendo <b>{dinero(Math.max(0, total - abono))}</b>
              </span>
              <button type="submit" className="mov-registrar" disabled={!valido}>
                Separar producto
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
                    <th>Producto</th>
                    <th>Total</th>
                    <th>Abonado</th>
                    <th>{ver === 'activo' ? 'Falta' : 'Estado'}</th>
                    <th>Límite</th>
                  </tr>
                </thead>
                <tbody>
                  {lista.map((s) => (
                    <tr key={s.id} className={sel === s.id ? 'sel' : ''} onClick={() => (setSel(s.id), setValor(''), setDevolver(''), setAviso(''))}>
                      <td>{s.numero}</td>
                      <td>
                        <strong>{s.clienteNombre}</strong>
                        <small className="gris">{s.clienteTelefono}</small>
                      </td>
                      <td>
                        {s.items.map((i) => (i.cantidad > 1 ? i.cantidad + ' × ' : '') + i.nombre + ' ' + i.detalle).join(', ')}
                        <small className="gris">{s.items.flatMap((i) => i.imeis || []).join(', ')}</small>
                      </td>
                      <td>{dinero(s.total)}</td>
                      <td>{dinero(pagado(s.id))}</td>
                      <td>{ver === 'activo' ? dinero(s.total - pagado(s.id)) : s.estado === 'entregado' ? 'Entregado' : 'Cancelado'}</td>
                      <td>{s.limite ? fechaLarga(s.limite + 'T12:00:00') : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {lista.length === 0 && <div className="vacio">No hay planes separe aquí.</div>}
            </div>

            {abierto && (
              <div className="campos3">
                <p className="ancho">
                  <strong>
                    {abierto.numero} · {abierto.clienteNombre}
                  </strong>{' '}
                  — {saldo > 0 ? 'falta ' + dinero(saldo) : 'ya está pago'}
                </p>
                {saldo > 0 ? (
                  <>
                    <label>
                      <span>Nuevo abono</span>
                      <input type="number" min="0" max={saldo} value={valor} onChange={(e) => setValor(e.target.value)} />
                    </label>
                    <Medio valor={pago} onCambiar={setPago} />
                    <button
                      type="button"
                      className="mov-registrar"
                      disabled={!(cajaAbierta && n > 0 && n <= saldo && listo(pago))}
                      onClick={() => (abonarSeparado(abierto, { ...pago, valor: n }), setValor(''), setAviso('Abono guardado.'))}
                    >
                      Guardar abono
                    </button>
                  </>
                ) : (
                  <button type="button" className="mov-registrar" onClick={() => (entregarSeparado(abierto, usuario), setSel(null), setAviso('Entregado: la venta quedó en Ventas para imprimir el recibo.'))}>
                    Entregar al cliente
                  </button>
                )}
                {(usuario?.rol === 'admin' || usuario?.permisos?.cancelarSepare) && (
                  <>
                    <label>
                      <span>Si cancela, devolver en efectivo</span>
                      <input type="number" min="0" max={pagado(abierto.id)} value={devolver} placeholder="0" onChange={(e) => setDevolver(e.target.value)} />
                    </label>
                    <button
                      type="button"
                      className="btn"
                      disabled={Number(devolver) > pagado(abierto.id) || (Number(devolver) > 0 && !cajaAbierta)}
                      onClick={() => {
                        if (!confirm('¿Cancelar el separe de ' + abierto.clienteNombre + '? El producto vuelve al inventario.')) return
                        cancelarSeparado(abierto, Number(devolver) || 0)
                        setSel(null)
                        setAviso('Separe cancelado.')
                      }}
                    >
                      Cancelar separe
                    </button>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </Ventana>
  )
}
