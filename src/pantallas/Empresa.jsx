import { useState } from 'react'
import Ventana from '../componentes/Ventana.jsx'
import ConfigUsuarios from '../componentes/ConfigUsuarios.jsx'
import { useConfig, guardarConfig } from '../almacen.js'
import { guardarNombreCaja, useCajaActual } from '../equipo.js'
import { Ticket } from '../componentes/Recibo.jsx'

const PESTANAS = [
  ['negocio', 'Negocio'],
  ['titular', 'Titular'],
  ['usuarios', 'Usuarios'],
]

// Venta de ejemplo para ver el recibo del sistema mientras se escribe
const EJEMPLO = {
  numero: 7,
  caja: 'Caja 1',
  fecha: new Date().toISOString(),
  vendedorNombre: 'Ejemplo',
  items: [
    { varianteId: 'a', nombre: 'iPhone 15 Pro Max', detalle: '256GB', cantidad: 1, precio: 5000000, garantiaDias: 90, imeis: ['000000000000000'] },
    { varianteId: 'b', nombre: 'Funda silicona', cantidad: 1, precio: 25000 },
  ],
  subtotal: 5025000,
  total: 5025000,
  pagos: [{ medio: 'Transferencia', banco: 'Nequi', valor: 5025000 }],
  cambio: 0,
}

export default function Empresa({ irA }) {
  const config = useConfig()
  const cajaActual = useCajaActual()
  const [pestana, setPestana] = useState('negocio')
  const [f, setF] = useState({ ...config })
  const [caja, setCaja] = useState(cajaActual)
  const [guardado, setGuardado] = useState(false)

  const poner = (campo, valor) => {
    setF({ ...f, [campo]: valor })
    setGuardado(false)
  }
  const campo = (clave, texto, extra = {}, clase) => (
    <label className={clase}>
      <span>{texto}</span>
      <input value={f[clave] || ''} onChange={(e) => poner(clave, e.target.value)} {...extra} />
    </label>
  )

  function guardar(e) {
    e.preventDefault()
    const limpio = (k) => (f[k] || '').trim()
    // el nombre de la caja es de este computador, no se comparte
    guardarNombreCaja(caja)
    guardarConfig({
      ...Object.fromEntries(['nit', 'titular', 'identificacion', 'correoContacto', 'whatsapp', 'ciudad', 'direccion', 'telefono', 'mensajeRecibo', 'garantiaTexto'].map((k) => [k, limpio(k)])),
      negocio: limpio('negocio') || 'Zona Originals',
      sonidoLector: f.sonidoLector !== false,
    })
    setGuardado(true)
  }

  return (
    <Ventana
      clase="blanca flotante empresa"
      titulo="Empresa"
      onCerrar={() => irA('inicio')}
      pie={
        <>
          {pestana !== 'usuarios' && (
            <button type="submit" form="form-empresa" className="btn oscuro">
              Guardar cambios
            </button>
          )}
          {guardado && pestana !== 'usuarios' && <span className="guardado">Guardado ✓</span>}
          <button className="btn ventana-ultimo" onClick={() => irA('inicio')}>
            Cerrar
          </button>
        </>
      }
    >
      <div className="entrada">
        <div className="ventana-pestanas">
          {PESTANAS.map(([k, t]) => (
            <button type="button" key={k} className={pestana === k ? 'activo' : ''} onClick={() => setPestana(k)}>
              {t}
            </button>
          ))}
        </div>
        <div className="informe-hoja">
          {pestana === 'usuarios' ? (
            <ConfigUsuarios />
          ) : (
            <form id="form-empresa" onSubmit={guardar} className={pestana === 'negocio' ? 'empresa-dos' : ''}>
              {pestana === 'negocio' ? (
                <>
                  <div className="campos">
                    {campo('negocio', 'Nombre del negocio', {}, 'ancho')}
                    {campo('nit', 'NIT / Cédula')}
                    {campo('telefono', 'Teléfono')}
                    {campo('direccion', 'Dirección', {}, 'ancho')}
                    {campo('ciudad', 'Ciudad')}
                    <label>
                      <span>Nombre de esta caja (solo este computador)</span>
                      <input
                        value={caja}
                        onChange={(e) => {
                          setCaja(e.target.value)
                          setGuardado(false)
                        }}
                        placeholder="Caja 1"
                      />
                    </label>
                    <label className="ancho casilla">
                      <input type="checkbox" checked={f.sonidoLector !== false} onChange={(e) => poner('sonidoLector', e.target.checked)} />
                      <span>Pitido al leer con la pistola de códigos</span>
                    </label>
                    {campo('mensajeRecibo', 'Mensaje al pie del recibo', {}, 'ancho')}
                    <label className="ancho">
                      <span>Texto de garantía (equipos con garantía)</span>
                      <textarea rows="3" value={f.garantiaTexto || ''} onChange={(e) => poner('garantiaTexto', e.target.value)} />
                    </label>
                  </div>
                  <div className="empresa-recibo">
                    <Ticket venta={EJEMPLO} config={{ ...f, negocio: f.negocio || 'Zona Originals' }} />
                  </div>
                </>
              ) : (
                <div className="campos">
                  {campo('titular', 'Nombre o razón social del titular', { placeholder: 'Quien responde legalmente por el negocio' })}
                  {campo('identificacion', 'NIT o cédula del titular')}
                  {campo('correoContacto', 'Correo de contacto (reclamos de datos)', { type: 'email' })}
                  {campo('whatsapp', 'WhatsApp del negocio', { placeholder: '573000000000' })}
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </Ventana>
  )
}
