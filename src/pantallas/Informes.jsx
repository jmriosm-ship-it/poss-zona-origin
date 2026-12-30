import Ventana from '../componentes/Ventana.jsx'
import Resumen from './Resumen.jsx'
import Ventas from './Ventas.jsx'
import Ganancias from './Ganancias.jsx'
import Facturas from './Facturas.jsx'
import { puede, useUsuario } from '../auth.js'

const INFORMES = [
  ['resumen', 'Resumen', Resumen],
  ['ventas', 'Ventas', Ventas],
  ['ganancias', 'Ganancias', Ganancias],
  ['facturas', 'Facturas', Facturas],
]

// Los cuatro informes en una sola ventana, con pestañas (cada quien ve solo las que tiene permitidas)
export default function Informes({ actual, irA, ...resto }) {
  const usuario = useUsuario()
  const [, , Contenido] = INFORMES.find(([id]) => id === actual)

  return (
    <Ventana
      clase="blanca flotante informes"
      titulo="Informes de ventas"
      onCerrar={() => irA('inicio')}
      pie={
        <button className="btn ventana-ultimo" onClick={() => irA('inicio')}>
          Cerrar
        </button>
      }
    >
      <div className="entrada">
        <div className="ventana-pestanas">
          {INFORMES.filter(([id]) => puede(usuario, id)).map(([id, texto]) => (
            <button key={id} className={actual === id ? 'activo' : ''} onClick={() => irA(id)}>
              {texto}
            </button>
          ))}
        </div>
        <div className="informe-hoja">
          <Contenido irA={irA} {...resto} />
        </div>
      </div>
    </Ventana>
  )
}
