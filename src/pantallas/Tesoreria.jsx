import { useState } from 'react'
import Ventana from '../componentes/Ventana.jsx'
import Deudas from './Deudas.jsx'
import { puede, useUsuario } from '../auth.js'
import { useTurnos, useVentas, useMovimientos, useAbonos, useCompras, useCreditos, useClientes, useGastos, useFinanciera } from '../almacen.js'
import { resumenTurno } from '../turno.js'
import { cajaDe, dinero, fechaHora, resumenCredito, saldoCliente, saldoCompra, saldoFinanciera } from '../utils.js'

// La plata de un vistazo, en una sola ventana: cajas abiertas y salidas, lo que te deben y lo que debes
export default function Tesoreria({ actual, irA }) {
  const usuario = useUsuario()
  const [lado, setLado] = useState('cobrar') // cuál de las dos pestañas de deudas
  const tab = actual === 'deudas' ? lado : 'caja'
  const verDeudas = (cual) => {
    setLado(cual)
    irA('deudas')
  }
  const turnos = useTurnos()
  const ventas = useVentas()
  const movimientos = useMovimientos()
  const abonos = useAbonos()
  const compras = useCompras()
  const creditos = useCreditos()
  const clientes = useClientes()
  const gastos = useGastos()
  const cobrosFin = useFinanciera()

  const abiertas = turnos
    .filter((t) => !t.fechaCierre)
    .map((t) => ({ t, efectivo: resumenTurno(t, ventas, abonos, compras, movimientos, creditos).esperado }))
  const enCajas = abiertas.reduce((s, c) => s + c.efectivo, 0)
  const porCobrar =
    clientes.reduce((s, c) => s + Math.max(0, saldoCliente(c.id, ventas, abonos)), 0) +
    creditos.filter((c) => c.estado === 'activo').reduce((s, c) => s + resumenCredito(c).saldo, 0) +
    ventas.reduce((s, v) => s + saldoFinanciera(v, cobrosFin), 0)
  const porPagar = compras.reduce((s, c) => s + saldoCompra(c), 0)
  const inicioMes = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString()
  const gastosMes = gastos.filter((g) => g.fecha >= inicioMes).reduce((s, g) => s + g.valor, 0)
  const salidas = movimientos.filter((m) => m.tipo === 'egreso').slice(0, 15)
  const pestanas = [
    ['caja', 'Caja y saldos', 'tesoreria', () => irA('tesoreria')],
    ['cobrar', 'Te deben', 'deudas', () => verDeudas('cobrar')],
    ['pagar', 'Debes', 'deudas', () => verDeudas('pagar')],
  ].filter((p) => puede(usuario, p[2]))

  return (
    <Ventana
      clase="blanca flotante tesoreria"
      titulo="Tesorería"
      onCerrar={() => irA('inicio')}
      pie={
        <>
          <button className="btn" onClick={() => irA('caja')}>
            Ir a la Caja
          </button>
          {puede(usuario, 'ganancias') && (
            <button className="btn" onClick={() => irA('ganancias')}>
              Registrar gasto
            </button>
          )}
          <button className="btn ventana-ultimo" onClick={() => irA('inicio')}>
            Cerrar
          </button>
        </>
      }
    >
      <div className="entrada">
        {puede(usuario, 'tesoreria') && (
          <div className="ventana-nums">
            <div className="negro">
              <span>Efectivo en cajas</span>
              <b>{dinero(enCajas)}</b>
            </div>
            <div>
              <span>Te deben</span>
              <b>{dinero(porCobrar)}</b>
            </div>
            <div>
              <span>Debes a proveedores</span>
              <b>{dinero(porPagar)}</b>
            </div>
            <div>
              <span>Gastos del mes</span>
              <b>{dinero(gastosMes)}</b>
            </div>
          </div>
        )}
        <div className="ventana-pestanas">
          {pestanas.map(([id, texto, , ir]) => (
            <button key={id} className={tab === id ? 'activo' : ''} onClick={ir}>
              {texto}
            </button>
          ))}
        </div>
        <div className="informe-hoja">
          {tab !== 'caja' ? (
            <Deudas key={tab} modo={tab} />
          ) : (
            <>
              <h3 className="entrada-sub">Cajas abiertas</h3>
              {abiertas.length === 0 ? (
                <div className="vacio">No hay cajas abiertas.</div>
              ) : (
                <table className="tabla">
                  <thead>
                    <tr>
                      <th>Caja</th>
                      <th>Abrió</th>
                      <th>Desde</th>
                      <th>Efectivo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {abiertas.map(({ t, efectivo }) => (
                      <tr key={t.id}>
                        <td>{cajaDe(t)}</td>
                        <td>{t.abrioPor || '—'}</td>
                        <td>{fechaHora(t.fechaApertura)}</td>
                        <td>
                          <strong>{dinero(efectivo)}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <h3 className="entrada-sub">Últimas salidas de efectivo</h3>
              {salidas.length === 0 ? (
                <div className="vacio">No hay salidas.</div>
              ) : (
                <table className="tabla">
                  <thead>
                    <tr>
                      <th>Motivo</th>
                      <th>Caja</th>
                      <th>Fecha</th>
                      <th>Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {salidas.map((m) => (
                      <tr key={m.id}>
                        <td>{m.motivo || 'Sin motivo'}</td>
                        <td>{cajaDe(m)}</td>
                        <td>{fechaHora(m.fecha)}</td>
                        <td>
                          <strong>{dinero(m.valor)}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}
        </div>
      </div>
    </Ventana>
  )
}
