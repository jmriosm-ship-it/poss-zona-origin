import { useState } from 'react'
import { useUsuarios, guardarUsuario, borrarUsuario } from '../almacen.js'
import { useUsuario, hashPin, nombreRol } from '../auth.js'
import { nuevoId } from '../utils.js'

const PANTALLAS_EXTRA = [
  ['proveedores', 'Proveedores', 'Ver y editar proveedores'],
  ['mercancia', 'Entradas y salidas', 'Mover mercancía sin venta'],
  ['tesoreria', 'Tesorería', 'Cajas y saldos'],
  ['clientes', 'Clientes', 'Lista de clientes'],
  ['ventas', 'Ventas', 'Solo las suyas'],
  ['deudas', 'Deudas', 'Cobrar y pagar'],
  ['compras', 'Entrada de mercancía', 'Registrar pedidos (ve los costos de la compra)'],
  ['facturas', 'Facturas', 'Ver y reimprimir recibos'],
]
const DESCUENTOS = [0, 5, 10, 20, 100]

function Interruptor({ titulo, detalle, activo, onCambiar }) {
  return (
    <label className="permiso">
      <span>
        {titulo}
        <small>{detalle}</small>
      </span>
      <input type="checkbox" role="switch" checked={activo} onChange={(e) => onCambiar(e.target.checked)} />
    </label>
  )
}

// Permisos extra de un trabajador
function Permisos({ u }) {
  const p = u.permisos || {}
  const poner = (cambio) => guardarUsuario({ ...u, permisos: { ...p, ...cambio } })
  const pantallas = p.pantallas || []
  const descuento = p.descuentoMax ?? 100
  return (
    <div className="permisos">
      <h4>Puede ver (además de Caja e Inventario)</h4>
      <div className="permisos-lista">
        {PANTALLAS_EXTRA.map(([k, t, d]) => (
          <Interruptor key={k} titulo={t} detalle={d} activo={pantallas.includes(k)} onCambiar={(si) => poner({ pantallas: si ? [...pantallas, k] : pantallas.filter((x) => x !== k) })} />
        ))}
      </div>
      <h4>Puede hacer</h4>
      <div className="permisos-lista">
        <Interruptor titulo="Crear y editar productos" detalle="Sin ver costos" activo={p.editarProductos !== false} onCambiar={(si) => poner({ editarProductos: si })} />
        <Interruptor titulo="Sacar dinero de la caja" detalle="Pagos a proveedor y otros gastos (Ctrl G)" activo={p.sacarDinero !== false} onCambiar={(si) => poner({ sacarDinero: si })} />
        <Interruptor titulo="Cancelar planes separe" detalle="Puede devolver plata al cliente" activo={Boolean(p.cancelarSepare)} onCambiar={(si) => poner({ cancelarSepare: si })} />
        <Interruptor titulo="Anular y devolver" detalle="Ventas ya hechas" activo={Boolean(p.anular)} onCambiar={(si) => poner({ anular: si })} />
      </div>
      <h4>Descuento máximo sin PIN</h4>
      <div className="permisos-desc">
        {(DESCUENTOS.includes(descuento) ? DESCUENTOS : [...DESCUENTOS, descuento].sort((x, y) => x - y)).map((n) => (
          <button type="button" key={n} className={descuento === n ? 'activo' : ''} onClick={() => poner({ descuentoMax: n })}>
            {n === 100 ? 'Sin límite' : n + '%'}
          </button>
        ))}
      </div>
    </div>
  )
}

// Usuarios del sistema: el administrador ve todo; el trabajador solo ve la Caja y el Inventario
export default function ConfigUsuarios() {
  const usuarios = useUsuarios()
  const yo = useUsuario()
  const [f, setF] = useState({ nombre: '', rol: 'vendedor', pin: '' })
  const [error, setError] = useState('')
  const [cambiando, setCambiando] = useState(null)
  const [pinNuevo, setPinNuevo] = useState('')
  const [permisosDe, setPermisosDe] = useState(null)

  const soloNumeros = (t) => t.replace(/\D/g, '').slice(0, 6)

  async function crear(e) {
    e.preventDefault()
    if (!f.nombre.trim()) return setError('Escribe el nombre.')
    if (f.pin.length < 4) return setError('El PIN debe tener entre 4 y 6 números.')
    setError('')
    guardarUsuario({ id: nuevoId(), nombre: f.nombre.trim(), rol: f.rol, pinHash: await hashPin(f.pin) })
    setF({ nombre: '', rol: 'vendedor', pin: '' })
  }

  async function guardarPin(u) {
    if (pinNuevo.length < 4) return alert('El PIN debe tener entre 4 y 6 números.')
    guardarUsuario({ ...u, pinHash: await hashPin(pinNuevo) })
    setCambiando(null)
    setPinNuevo('')
  }

  function borrar(u) {
    const admins = usuarios.filter((x) => x.rol === 'admin')
    if (u.id === yo?.id) return alert('No puedes borrar tu propio usuario.')
    if (u.rol === 'admin' && admins.length === 1) return alert('Debe quedar al menos un administrador.')
    if (confirm(`¿Borrar a ${u.nombre}? Sus ventas quedan guardadas.`)) borrarUsuario(u.id)
  }

  return (
    <div className="panel">
      <div className="panel-cabeza">
        <div>
          <h2>Usuarios</h2>
          <p className="sub">El trabajador ve Caja, Productos, Cotizaciones, Plan separe y Garantías, sin costos; en «Permisos» le das más. El administrador ve todo.</p>
        </div>
      </div>

      <form className="inline-form" onSubmit={crear}>
        <input placeholder="Nombre" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
        <select value={f.rol} onChange={(e) => setF({ ...f, rol: e.target.value })}>
          <option value="vendedor">Trabajador</option>
          <option value="admin">Administrador</option>
        </select>
        <input type="password" inputMode="numeric" placeholder="PIN (4 a 6 números)" value={f.pin} onChange={(e) => setF({ ...f, pin: soloNumeros(e.target.value) })} />
        <button className="btn oscuro chico" type="submit">
          Crear usuario
        </button>
      </form>
      {error && <p className="error">{error}</p>}

      <table className="tabla" style={{ marginTop: 14 }}>
        <thead>
          <tr>
            <th>Usuario</th>
            <th>Rol</th>
            <th>Caja</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {usuarios.flatMap((u) => [
            <tr key={u.id}>
              <td>
                <strong>{u.nombre}</strong> {u.id === yo?.id && <span className="chip">Tú</span>}
              </td>
              <td>{nombreRol(u.rol)}</td>
              <td>
                {u.rol === 'admin' ? (
                  <span className="gris">—</span>
                ) : (
                  <select value={u.caja || ''} onChange={(e) => guardarUsuario({ ...u, caja: e.target.value })}>
                    <option value="">La de cada computador</option>
                    <option value="Caja 1">Caja 1</option>
                    <option value="Caja 2">Caja 2</option>
                  </select>
                )}
              </td>
              <td className="acciones">
                {cambiando === u.id ? (
                  <span className="inline-form" style={{ display: 'inline-flex', marginBottom: 0 }}>
                    <input type="password" inputMode="numeric" placeholder="Nuevo PIN" value={pinNuevo} onChange={(e) => setPinNuevo(soloNumeros(e.target.value))} style={{ width: 110 }} />
                    <button className="btn chico oscuro" onClick={() => guardarPin(u)}>
                      Guardar
                    </button>
                  </span>
                ) : (
                  <>
                    {u.rol !== 'admin' && (
                      <button className="enlace" onClick={() => setPermisosDe(permisosDe === u.id ? null : u.id)}>
                        Permisos
                      </button>
                    )}
                    <button className="enlace" onClick={() => setCambiando(u.id)}>
                      Cambiar PIN
                    </button>
                    <button className="enlace peligro" onClick={() => borrar(u)}>
                      Borrar
                    </button>
                  </>
                )}
              </td>
            </tr>,
            permisosDe === u.id && (
              <tr key={u.id + 'p'}>
                <td colSpan={4}>
                  <Permisos u={u} />
                </td>
              </tr>
            ),
          ])}
        </tbody>
      </table>
    </div>
  )
}
