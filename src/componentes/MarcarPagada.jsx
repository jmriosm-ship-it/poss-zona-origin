import { useState } from 'react'
import { useUsuario } from '../auth.js'
import { abonarCompra, registrarAccion } from '../almacen.js'
import { dinero, saldoCompra } from '../utils.js'

// Marca una compra como pagada: registra el pago de lo que se debe con el medio escogido.
// En efectivo sale de la caja (baja el efectivo esperado); por transferencia no toca la caja.
export default function MarcarPagada({ compra, onCerrar }) {
  const saldo = saldoCompra(compra)
  const usuario = useUsuario()
  const puedeSacar = usuario?.rol === 'admin' || usuario?.permisos?.sacarDinero !== false
  const [medio, setMedio] = useState('Transferencia')

  function pagar() {
    abonarCompra(compra.id, saldo, medio)
    registrarAccion('Marcó una compra como pagada', compra.proveedor + ' · $' + saldo + ' · ' + medio)
    onCerrar()
  }

  return (
    <div className="fondo-modal" onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}>
      <div className="modal modal-chico">
        <div className="panel-cabeza">
          <div>
            <h2>Marcar como pagada</h2>
            <p className="sub">
              {compra.proveedor} · se paga {dinero(saldo)}
            </p>
          </div>
          <button type="button" className="boton-icono" onClick={onCerrar} aria-label="Cerrar">
            ✕
          </button>
        </div>
        <div className="cupo-nombre">
          <span className="gris">¿Cómo se pagó?</span>
          <select value={medio} onChange={(e) => setMedio(e.target.value)}>
            <option value="Transferencia">Transferencia (no toca la caja)</option>
            {puedeSacar && <option value="Efectivo">Efectivo (sale de la caja)</option>}
          </select>
        </div>
        <div className="modal-pie">
          <button type="button" className="btn" onClick={onCerrar}>
            Cancelar
          </button>
          <button type="button" className="btn oscuro" onClick={pagar}>
            Pagado
          </button>
        </div>
      </div>
    </div>
  )
}
