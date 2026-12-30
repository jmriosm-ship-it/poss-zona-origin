import { useState } from 'react'
import Ventana from '../componentes/Ventana.jsx'
import Calendario from '../componentes/Calendario.jsx'
import { ModalConsumo, ModalHistorial } from '../componentes/CupoTrabajadores.jsx'
import PagarSueldo from '../componentes/PagarSueldo.jsx'
import { useUsuarios, useVentas, useTurnos, useNomina, guardarUsuario } from '../almacen.js'
import { nombreRol, useUsuario } from '../auth.js'
import { estadoCupo } from '../nomina.js'
import { aFechaISO, cajaDe, dinero, fechaHora, netoVenta } from '../utils.js'

const PESTANAS = ['Calendario', 'Cupo y pagos', 'Cajas que abrió']

// Empleados: ventas de cada uno (todas las cajas), su calendario, cupo, sueldo y cajas
export default function Trabajadores({ irA }) {
  const usuarios = useUsuarios()
  const ventas = useVentas().filter((v) => v.estado !== 'anulada')
  const turnos = useTurnos()
  const nomina = useNomina()
  const admin = useUsuario()?.rol === 'admin'
  const [elegidoId, setElegidoId] = useState('')
  const [pestana, setPestana] = useState(PESTANAS[0])
  const [accion, setAccion] = useState(null) // 'consumo', 'pago', 'historial' o 'cupo'
  const [cupo, setCupo] = useState('')

  const hoy = aFechaISO(new Date())
  const mesActual = hoy.slice(0, 7)
  const filas = usuarios.map((u) => {
    const propias = ventas.filter((v) => v.vendedorId === u.id)
    const deHoy = propias.filter((v) => aFechaISO(new Date(v.fecha)) === hoy)
    const delMes = propias.filter((v) => aFechaISO(new Date(v.fecha)).startsWith(mesActual))
    const suma = (l) => l.reduce((s, v) => s + netoVenta(v), 0)
    return { u, hoyN: deHoy.length, hoyTotal: suma(deHoy), mesN: delMes.length, mesTotal: suma(delMes), ...estadoCupo(u, nomina) }
  })
  const sinDueno = ventas.filter((v) => !v.vendedorId || !usuarios.some((u) => u.id === v.vendedorId)).length
  const fila = filas.find((f) => f.u.id === elegidoId) || filas[0] || null
  const usuario = fila?.u
  const turnosUsuario = usuario ? turnos.filter((t) => t.abrioId === usuario.id || t.cerroId === usuario.id).slice(0, 10) : []
  const cerrar = () => setAccion(null)

  function guardarCupo(e) {
    e.preventDefault()
    guardarUsuario({ ...usuario, cupo: Math.max(0, Number(cupo) || 0) })
    cerrar()
  }

  return (
    <>
      <Ventana
        clase="blanca flotante"
        titulo="Empleados"
        onCerrar={() => irA('inicio')}
        pie={
          <>
            <button className="btn" disabled={!usuario} onClick={() => setAccion('consumo')}>
              Registrar consumo
            </button>
            {admin && (
              <button className="btn" disabled={!usuario} onClick={() => setAccion('pago')}>
                Pagar sueldo
              </button>
            )}
            <button
              className="btn"
              disabled={!usuario}
              onClick={() => {
                setCupo(String(usuario.cupo || ''))
                setAccion('cupo')
              }}
            >
              Cambiar cupo
            </button>
            <button className="btn" disabled={!usuario} onClick={() => setAccion('historial')}>
              Historial
            </button>
            <button className="btn ventana-ultimo" onClick={() => irA('inicio')}>
              Cerrar
            </button>
            {admin && (
              <button className="btn principal-v" onClick={() => irA('empresa')}>
                + Nuevo empleado
              </button>
            )}
          </>
        }
      >
        <div className="entrada">
          <div className="entrada-tabla corta">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Empleado</th>
                  <th>Cargo</th>
                  <th>Ventas hoy</th>
                  <th>Vendido hoy</th>
                  <th>Ventas del mes</th>
                  <th>Vendido en el mes</th>
                  <th>Cupo</th>
                  <th>Ha sacado</th>
                </tr>
              </thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.u.id} className={f === fila ? 'sel' : ''} onClick={() => setElegidoId(f.u.id)}>
                    <td>
                      <strong>{f.u.nombre}</strong>
                    </td>
                    <td>{nombreRol(f.u.rol)}</td>
                    <td>{f.hoyN}</td>
                    <td>
                      <strong>{dinero(f.hoyTotal)}</strong>
                    </td>
                    <td>{f.mesN}</td>
                    <td>
                      <strong>{dinero(f.mesTotal)}</strong>
                    </td>
                    <td>{f.cupo ? dinero(f.cupo) : '—'}</td>
                    <td>{f.pendiente > 0 ? <span className="badge bajo">{dinero(f.pendiente)}</span> : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="ventana-pestanas">
            {PESTANAS.map((t) => (
              <button key={t} className={pestana === t ? 'activo' : ''} onClick={() => setPestana(t)}>
                {t}
              </button>
            ))}
            <span>{usuario?.nombre}</span>
          </div>

          <div className="empleado-detalle">
            {usuario && pestana === 'Calendario' && <Calendario key={usuario.id} vendedorId={usuario.id} />}
            {usuario && pestana === 'Cupo y pagos' && (
              <div className="entrada-totales">
                <span>
                  Cupo <b>{dinero(fila.cupo)}</b> · ha sacado sin pagar <b>{dinero(fila.pendiente)}</b> · le queda <b>{dinero(fila.disponible)}</b>
                  {usuario.sueldo > 0 ? ' · sueldo ' + dinero(usuario.sueldo) : ''}
                </span>
                <button className="enlace" onClick={() => setAccion('historial')}>
                  Ver historial
                </button>
              </div>
            )}
            {usuario && pestana === 'Cajas que abrió' && (
              <div className="entrada-tabla">
                <table className="tabla">
                  <thead>
                    <tr>
                      <th>Caja</th>
                      <th>Abierta</th>
                      <th>Empezó con</th>
                      <th>Cerrada</th>
                      <th>Terminó con</th>
                    </tr>
                  </thead>
                  <tbody>
                    {turnosUsuario.map((t) => (
                      <tr key={t.id}>
                        <td>{cajaDe(t)}</td>
                        <td>{fechaHora(t.fechaApertura)}</td>
                        <td>{dinero(t.inicial)}</td>
                        <td>{t.fechaCierre ? fechaHora(t.fechaCierre) : 'Abierta'}</td>
                        <td>{t.fechaCierre ? dinero(t.contado) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {turnosUsuario.length === 0 && <div className="vacio">Todavía no ha abierto ni cerrado cajas.</div>}
              </div>
            )}
          </div>

          {sinDueno > 0 && (
            <div className="entrada-totales">
              <span>
                {sinDueno} {sinDueno === 1 ? 'venta' : 'ventas'} sin vendedor registrado (hechas antes de crear los usuarios).
              </span>
            </div>
          )}
        </div>
      </Ventana>

      {accion === 'consumo' && <ModalConsumo usuario={usuario} nomina={nomina} onCerrar={cerrar} />}
      {accion === 'pago' && <PagarSueldo usuario={usuario} onCerrar={cerrar} />}
      {accion === 'historial' && <ModalHistorial usuario={usuario} nomina={nomina} onCerrar={cerrar} />}
      {accion === 'cupo' && (
        <div className="fondo-modal" onMouseDown={(e) => e.target === e.currentTarget && cerrar()}>
          <form className="modal modal-chico" onSubmit={guardarCupo}>
            <div className="panel-cabeza">
              <div>
                <h2>Cupo de {usuario.nombre}</h2>
                <p className="sub">Lo que puede sacar de la tienda.</p>
              </div>
            </div>
            <div className="campos">
              <label className="ancho">
                <span>Cupo</span>
                <input type="number" min="0" autoFocus value={cupo} onChange={(e) => setCupo(e.target.value)} />
              </label>
            </div>
            <div className="modal-pie">
              <button type="button" className="btn" onClick={cerrar}>
                Cancelar
              </button>
              <button type="submit" className="btn oscuro">
                Guardar
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  )
}
