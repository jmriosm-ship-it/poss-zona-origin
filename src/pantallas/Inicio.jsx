import Icono from '../componentes/Iconos.jsx'
import { useProductos, useVentas, useClientes, useCreditos, useConfig } from '../almacen.js'
import { useUsuario } from '../auth.js'
import { cajasRepetidas, imeisVendidosDosVeces } from '../alertas.js'
import { analizarInventario } from '../inteligente.js'
import { cuotasPorAvisar } from '../recordatorios.js'
import { useCajaActual } from '../equipo.js'
import { dinero, esHoyISO, netoVenta } from '../utils.js'

// Pantalla de inicio: el logo difuminado, lo vendido hoy y los avisos que piden atención.

export default function Inicio({ irA, nube }) {
  const usuario = useUsuario()
  const caja = useCajaActual()
  const config = useConfig()
  const productos = useProductos()
  const ventas = useVentas()
  const clientes = useClientes()
  const creditos = useCreditos()

  const hoy = ventas.filter((v) => v.estado !== 'anulada' && esHoyISO(v.fecha))
  const vendidoHoy = hoy.reduce((s, v) => s + netoVenta(v), 0)
  const repetidos = usuario?.rol === 'admin' ? imeisVendidosDosVeces(ventas) : []
  const porReponer = analizarInventario(productos, ventas)
  const avisosCuotas = usuario?.rol === 'admin' ? cuotasPorAvisar(creditos, clientes, config) : []
  const cajasIguales = usuario?.rol === 'admin' ? cajasRepetidas(ventas) : []

  return (
    <div className="portada">
      <img className="portada-marca" src="./logo-portada.png" alt="" />

      <div className="portada-avisos">
      {usuario?.rol === 'admin' && repetidos.length > 0 && (
        <div className="aviso-legal" style={{ marginBottom: 16 }}>
          <strong>Revisa estos equipos: aparecen vendidos más de una vez.</strong> Puede pasar si dos cajas vendieron el mismo equipo al mismo tiempo. Anula una de las ventas en
          Ventas.
          <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
            {repetidos.map((r) => (
              <li key={r.imei}>
                IMEI {r.imei}: {r.ventas.map((v) => v.etiqueta).join(' y ')}
              </li>
            ))}
          </ul>
        </div>
      )}
      {avisosCuotas.length > 0 && (
        <div className="aviso-legal" style={{ marginBottom: 16 }}>
          <strong>{avisosCuotas.length} {avisosCuotas.length === 1 ? 'cuota por avisar' : 'cuotas por avisar'} por WhatsApp</strong> (vencen hoy, mañana o están vencidas).{' '}
          <button className="enlace" onClick={() => irA('deudas')}>
            Ver y enviar
          </button>
        </div>
      )}
      {porReponer.length > 0 && (
        <div className="aviso-legal" style={{ marginBottom: 16 }}>
          <strong>Inventario: {porReponer.length} {porReponer.length === 1 ? 'producto necesita' : 'productos necesitan'} reposición.</strong>{' '}
          {porReponer.slice(0, 4).map((f) => f.nombre + (f.nivel === 'agotado' ? ' (agotado)' : ' (quedan ' + f.stock + ')')).join(', ')}
          {porReponer.length > 4 && '…'}{' '}
          <button className="enlace" onClick={() => irA('inventario')}>
            Ver
          </button>
        </div>
      )}
      {cajasIguales.length > 0 && (
        <div className="aviso-legal" style={{ marginBottom: 16 }}>
          <strong>Dos computadores usan el mismo nombre de caja ({cajasIguales.join(', ')}).</strong> Ponle un nombre distinto a cada uno en Empresa → Negocio → "Nombre de esta
          caja" (Caja 1 y Caja 2), para que no se repitan los números de ticket y cada caja tenga su propio cierre.
        </div>
      )}
      {nube?.configurada && !nube.correo && (
        <div className="aviso-legal" style={{ marginBottom: 16 }}>
          Este computador <strong>no está conectado a la nube</strong>, así que no comparte las ventas ni el inventario con el otro computador. Conéctalo en Mantenimiento → Nube.
        </div>
      )}

      </div>

      <div className="portada-pie">
        <div>
          <small>Hoy en {caja}</small>
          <strong>{dinero(vendidoHoy)}</strong>
          <span>
            {hoy.length} {hoy.length === 1 ? 'venta' : 'ventas'}
          </span>
        </div>
        <button className="btn" onClick={() => irA('caja')}>
          <Icono nombre="mas" tam={18} /> Nueva venta
        </button>
      </div>
    </div>
  )
}
