import { useEffect, useState } from 'react'
import { useClientes, useConfig, useProductos, useVentas } from '../almacen.js'
import { aFechaISO, calcularCuota, dinero, esQuincenal, listaNumeros, normalizarSerial, nuevoId, serialValido, sumarDias, sumarMeses, BANCOS } from '../utils.js'
import { constanciaAutorizacion } from '../legal.js'
import { abrirVisor } from '../visor.js'
import Ventana from './Ventana.jsx'

const MEDIOS = [
  ['efectivo', 'Efectivo'],
  ['transferencia', 'Transferencia'],
  ['tarjeta', 'Tarjeta'],
  ['fiado', 'Fiado'],
  ['credito', 'Crédito (cuotas)'],
  ['financiera', 'Financiera (te paga después)'],
  ['retoma', 'Retoma'],
]
const BILLETES = [10000, 20000, 50000, 100000]

// Cobro en ventana flotante: combina medios de pago, incluido el fiado y el crédito en cuotas.
// Si la venta ya tiene un cliente elegido en la caja, el fiado y el crédito quedan a su nombre.
const PORCENTAJES_INICIAL = [10, 20, 30, 40, 50]

export default function Cobro({ total, ticket, articulos, clienteInicial, lineas = [], onPrecio, exigePin = false, onAutorizar, onCancelar, onConfirmar }) {
  const clientes = useClientes()
  const config = useConfig()
  const tasas = listaNumeros(config.creditoTasas)
  const plazosMensual = listaNumeros(config.creditoPlazos)
  const plazosQuincenal = listaNumeros(config.creditoPlazosQuincenal || '24, 36, 48')
  const tasaMax = Number(config.tasaMaximaMensual) || 0

  const ventasAntes = useVentas()
  const [v, setV] = useState({ efectivo: '', transferencia: '', tarjeta: '', fiado: '', credito: '', financiera: '', retoma: '' })
  const productos = useProductos()
  const [usado, setUsado] = useState({ modelo: '', imei: '', precio: '' }) // el equipo que se recibe en retoma
  const [sel, setSel] = useState('efectivo') // medio que se está llenando
  const [auto, setAuto] = useState(null) // medio que toma solo lo que falta
  const [nombreFin, setNombreFin] = useState('')
  const [banco, setBanco] = useState('') // a qué banco llegó la transferencia
  const [otroBanco, setOtroBanco] = useState('')
  const financieras = [...new Set(ventasAntes.map((x) => x.financieraNombre).filter(Boolean))]
  const [clienteId, setClienteId] = useState('')
  const [autoriza, setAutoriza] = useState(false)
  const [cedula, setCedula] = useState(clienteInicial?.cedula || '')
  const [datos, setDatos] = useState({}) // lo que se escribe del cliente
  const [busca, setBusca] = useState('')
  const [creando, setCreando] = useState(false)
  // si ya está guardado (elegido en la caja, en la lista o por su cédula) se usa su ficha
  const elegidoId = clienteInicial?.id || clienteId
  const existente = elegidoId
    ? clientes.find((c) => c.id === elegidoId) || clienteInicial
    : clientes.find((c) => c.cedula && c.cedula === cedula.trim()) || null
  const dato = (k) => datos[k] ?? existente?.[k] ?? ''
  const ponDato = (k) => (e) => setDatos({ ...datos, [k]: e.target.value })
  const nombre = existente ? existente.nombre : datos.nombre || ''
  const q = busca.trim().toLowerCase()
  const encontrados = q ? clientes.filter((c) => [c.nombre, c.cedula, c.telefono, c.whatsapp].some((x) => String(x || '').toLowerCase().includes(q))).slice(0, 5) : []
  // elegir un cliente guardado (o soltar el elegido, con null)
  const elegir = (c) => {
    setClienteId(c?.id || '')
    setCedula(c?.cedula || '')
    setDatos({})
    setBusca('')
    setCreando(false)
  }
  const [frecuencia, setFrecuencia] = useState('mensual') // 'mensual' o 'quincenal' (cada 15 días)
  const plazos = esQuincenal(frecuencia) ? plazosQuincenal : plazosMensual
  const [plazo, setPlazo] = useState(plazosMensual.includes(12) ? 12 : plazosMensual[0] || 12)
  const [tasa, setTasa] = useState(tasas[0] ?? 2)
  const [primera, setPrimera] = useState(sumarMeses(aFechaISO(new Date()), 1))

  // Esc vuelve a la venta
  useEffect(() => {
    const alTeclear = (e) => {
      if (e.key === 'Escape') onCancelar()
      if (e.key === 'F9') {
        e.preventDefault()
        document.querySelector('form.ventana.cobro')?.requestSubmit()
      }
    }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  }, [onCancelar])

  // el medio "automático" siempre vale lo que falta, aunque cambie el precio
  const otros = MEDIOS.reduce((s, [k]) => s + (k === auto ? 0 : Number(v[k]) || 0), 0)
  const valores = auto ? { ...v, [auto]: String(Math.max(0, total - otros)) } : v
  const num = (k) => Number(valores[k]) || 0
  const pagado = num('efectivo') + num('transferencia') + num('tarjeta') + num('fiado') + num('credito') + num('financiera') + num('retoma')
  const hayFinanciera = num('financiera') > 0
  const falta = total - pagado
  const cambio = Math.max(0, pagado - total)
  const hayFiado = num('fiado') > 0
  const hayCredito = num('credito') > 0
  const clienteListo = Boolean(existente?.autorizacion) || autoriza
  const datosListos = nombre.trim() !== '' && cedula.trim().length >= 5

  // Crédito en cuotas: lo que no se financia ni se fía es la cuota inicial
  const inicial = total - num('credito') - num('fiado') - num('financiera')
  const inicialPct = total > 0 ? (inicial / total) * 100 : 0
  const cuota = hayCredito ? calcularCuota(num('credito'), Number(plazo), Number(tasa), frecuencia) : 0
  const totalCredito = cuota * Number(plazo)
  const errorCredito = !hayCredito
    ? ''
    : inicialPct + 0.0001 < (Number(config.creditoInicialMin) || 0)
        ? `La cuota inicial mínima es ${config.creditoInicialMin}% (${dinero((total * config.creditoInicialMin) / 100)}).`
        : tasaMax && Number(tasa) > tasaMax
          ? `El interés (${tasa}%) supera el tope mensual permitido (${tasaMax}%).`
          : ''

  const financieraLista = !hayFinanciera || nombreFin.trim() !== ''
  const hayTransferencia = num('transferencia') > 0
  const bancoElegido = banco === 'Otro' ? otroBanco.trim() : banco
  const bancoListo = !hayTransferencia || bancoElegido !== ''
  const hayRetoma = num('retoma') > 0
  const imeiUsado = normalizarSerial(usado.imei)
  const errorRetoma = !hayRetoma
    ? ''
    : !usado.modelo.trim() || !serialValido(imeiUsado)
      ? 'Escribe el modelo y el IMEI del equipo que recibes.'
      : productos.some((p) => p.variantes.some((x) => (x.imeis || []).includes(imeiUsado)))
        ? 'Ese IMEI ya está en el inventario.'
        : !(Number(usado.precio) > 0)
          ? 'Escribe en cuánto se va a vender el equipo recibido.'
          : ''
  const valido = !errorRetoma && pagado >= total && cambio <= num('efectivo') && datosListos && clienteListo && !errorCredito && !exigePin && financieraLista && bancoListo

  // Cuota inicial por porcentaje: lo demás se financia; la inicial se anota en efectivo (se puede cambiar de medio)
  const aplicarInicial = (p) => {
    const ini = Math.round((total * p) / 100)
    const otroMedio = num('transferencia') > 0 || num('tarjeta') > 0
    setV({ ...valores, credito: String(Math.max(0, total - ini - num('fiado'))), efectivo: otroMedio ? valores.efectivo : String(ini) })
    setAuto(null)
  }

  // Llena el medio con lo que falta para completar el total
  const completar = (k) => poner(k, String(Math.max(0, total - (pagado - num(k)))))

  function confirmar(e) {
    e.preventDefault()
    if (!valido) return
    const pagos = MEDIOS.filter(([k]) => num(k) > 0).map(([k, texto]) => ({ medio: k === 'credito' ? 'Crédito' : k === 'financiera' ? 'Financiera' : texto, valor: num(k), ...(k === 'transferencia' ? { banco: bancoElegido } : {}) }))
    // el cliente queda guardado (o actualizado) en Clientes
    const contacto = Object.fromEntries(['telefono', 'whatsapp', 'correo', 'nota'].map((k) => [k, dato(k).trim()]))
    const cliente = {
      ...(existente || { id: nuevoId() }),
      ...contacto,
      nombre: nombre.trim(),
      cedula: cedula.trim(),
      autorizacion: existente?.autorizacion || constanciaAutorizacion(),
    }
    const credito = hayCredito
      ? { financiado: num('credito'), plazo: Number(plazo), tasa: Number(tasa), primeraFecha: primera, cuotaInicial: inicial, frecuencia }
      : null
    onConfirmar(pagos, cambio, cliente, credito, { clienteNombre: nombre.trim(), clienteCedula: cedula.trim(), clienteTelefono: cliente.telefono, clienteCorreo: cliente.correo, ...(hayFinanciera ? { financieraNombre: nombreFin.trim() } : {}), ...(hayRetoma ? { retoma: { modelo: usado.modelo.trim(), imei: imeiUsado, precio: Number(usado.precio), valor: num('retoma') } } : {}) })
  }

  // elegir un medio le pone lo que falta; si antes se tocó otro por error, ese se quita solo
  const elegirMedio = (k) => {
    setSel(k)
    setAuto(k !== 'credito' && k !== 'retoma' && !(Number(v[k]) > 0) ? k : null)
  }
  const poner = (k, valor) => {
    setV({ ...valores, [k]: valor })
    setAuto(null)
  }
  const textoMedio = Object.fromEntries(MEDIOS)[sel]

  return (
    <div className="cobro-pantalla">
      <Ventana como="form" onSubmit={confirmar} clase="blanca cobro" titulo={'Cobrar · ' + ticket} onCerrar={onCancelar}>
        <div className="cobro-izq">
          {lineas.length > 0 && onPrecio && (
            <div className="cobro-productos">
              {lineas.map((l) => {
                const normal = l.precioOriginal ?? l.precio
                return (
                  <div className="cobro-prod" key={l.varianteId}>
                    <span>
                      {l.nombre}
                      {l.detalle && <small className="gris"> {l.detalle}</small>} <b>× {l.cantidad}</b>
                    </span>
                    {l.precio < normal && <small className="gris">Normal {dinero(normal)}</small>}
                    <input type="number" min="0" max={normal} value={l.precio} onChange={(e) => onPrecio(l.varianteId, e.target.value)} title="Precio por unidad: bájalo si le haces una rebaja" />
                  </div>
                )
              })}
            </div>
          )}

          <div className="cobro-caja">
            <strong>
              Cliente <span className="gris">{existente ? '· ya está en Clientes' : creando ? '· se guarda en Clientes' : ''}</span>
            </strong>
            {elegidoId && existente ? (
              <>
                <div className="cobro-elegido">
                  <span>
                    <b>{existente.nombre}</b>
                    <small className="gris">{[existente.cedula, existente.telefono].filter(Boolean).join(' · ')}</small>
                  </span>
                  {!clienteInicial && (
                    <button type="button" className="cobro-op" onClick={() => elegir(null)}>
                      Cambiar
                    </button>
                  )}
                </div>
                {!(existente.cedula?.length >= 5) && <input placeholder="Le falta la cédula: escríbela" value={cedula} onChange={(e) => setCedula(e.target.value)} />}
              </>
            ) : (
              <>
                <div className="cobro-busca">
                  <input
                    placeholder="Buscar por nombre, cédula o teléfono"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter') return
                      e.preventDefault()
                      if (encontrados[0]) elegir(encontrados[0])
                    }}
                  />
                  <button type="button" className={'cobro-op' + (creando ? ' activo' : '')} onClick={() => (setCreando(!creando), setBusca(''))}>
                    + Crear cliente
                  </button>
                </div>
                {q && (
                  <div className="cobro-resultados">
                    {encontrados.map((c) => (
                      <button type="button" key={c.id} onClick={() => elegir(c)}>
                        <b>{c.nombre}</b>
                        <small className="gris">{[c.cedula, c.telefono].filter(Boolean).join(' · ')}</small>
                      </button>
                    ))}
                    {encontrados.length === 0 && <span className="gris">No está. Créalo con «+ Crear cliente».</span>}
                  </div>
                )}
                {creando && (
                  <div className="cobro-cliente">
                    <input placeholder="Cédula o NIT" value={cedula} onChange={(e) => setCedula(e.target.value)} autoFocus />
                    <input className="dos" placeholder="Nombre completo" value={nombre} readOnly={!!existente} onChange={ponDato('nombre')} />
                    <input placeholder="Teléfono" value={dato('telefono')} onChange={ponDato('telefono')} />
                    <input placeholder="WhatsApp" value={dato('whatsapp')} onChange={ponDato('whatsapp')} />
                    <input type="email" placeholder="Correo" value={dato('correo')} onChange={ponDato('correo')} />
                    <input className="tres" placeholder="Nota (opcional)" value={dato('nota')} onChange={ponDato('nota')} />
                  </div>
                )}
              </>
            )}
            {(creando || existente) && !existente?.autorizacion && (
              <label className="cobro-casilla">
                <input type="checkbox" checked={autoriza} onChange={(e) => setAutoriza(e.target.checked)} />
                <span>
                  El cliente <strong>autorizó</strong> guardar sus datos.{' '}
                  <button type="button" className="enlace" onClick={() => abrirVisor('legal', 'clientes')}>
                    Ver texto
                  </button>
                </span>
              </label>
            )}
          </div>

          <div className="cobro-medios">
            {MEDIOS.map(([k, texto]) => (
              <button type="button" key={k} className={'cobro-op' + (sel === k ? ' activo' : '')} onClick={() => elegirMedio(k)}>
                {texto.replace(' (cuotas)', '').replace(' (te paga después)', '')}
                {num(k) > 0 && <small>{dinero(num(k))}</small>}
              </button>
            ))}
          </div>

          <label className="cobro-monto">
            <span>{sel === 'efectivo' ? 'Recibe en efectivo' : sel === 'credito' ? 'Valor a financiar' : sel === 'financiera' ? 'Paga la financiera' : sel === 'retoma' ? 'Le reconoces por el equipo usado' : 'Valor en ' + textoMedio.toLowerCase()}</span>
            <input key={sel} type="number" min="0" autoFocus placeholder="0" value={valores[sel]} onFocus={(e) => e.target.select()} onChange={(e) => poner(sel, e.target.value)} />
          </label>

          <div className="cobro-fila">
            {sel !== 'retoma' && (
              <button type="button" className="cobro-op" onClick={() => completar(sel)}>
                {sel === 'efectivo' ? 'Exacto' : 'Lo que falta'}
              </button>
            )}
            {sel === 'efectivo' &&
              BILLETES.map((b) => (
                <button type="button" key={b} className="cobro-op" onClick={() => poner('efectivo', String(b))}>
                  {dinero(b)}
                </button>
              ))}
            {sel === 'credito' && (
              <>
                <span className="gris">Inicial:</span>
                {PORCENTAJES_INICIAL.map((p) => (
                  <button
                    type="button"
                    key={p}
                    className={'cobro-op' + (hayCredito && Math.round(inicialPct) === p ? ' activo' : '')}
                    disabled={p < (Number(config.creditoInicialMin) || 0)}
                    title={p < (Number(config.creditoInicialMin) || 0) ? 'Menos del mínimo permitido (' + config.creditoInicialMin + '%)' : ''}
                    onClick={() => aplicarInicial(p)}
                  >
                    {p}%
                  </button>
                ))}
              </>
            )}
          </div>

          {(sel === 'retoma' || hayRetoma) && (
            <div className="cobro-caja">
              <strong>Equipo que recibes</strong>
              <div className="cobro-cliente">
                <input placeholder="Modelo (ej. iPhone 12 128GB)" value={usado.modelo} onChange={(e) => setUsado({ ...usado, modelo: e.target.value })} />
                <input placeholder="IMEI / serial" value={usado.imei} onChange={(e) => setUsado({ ...usado, imei: e.target.value })} />
                <input type="number" min="0" placeholder="Precio de venta" value={usado.precio} onChange={(e) => setUsado({ ...usado, precio: e.target.value })} />
              </div>
              <small className="gris">Entra al inventario en «Usados».</small>
            </div>
          )}

          {hayTransferencia && (
            <div className="cobro-caja">
              <strong>¿A qué banco llegó la transferencia?</strong>
              <div className="cobro-fila">
                {[...BANCOS, 'Otro'].map((b) => (
                  <button type="button" key={b} className={'cobro-op' + (banco === b ? ' activo' : '')} onClick={() => setBanco(b)}>
                    {b}
                  </button>
                ))}
              </div>
              {banco === 'Otro' && <input placeholder="Nombre del banco" value={otroBanco} onChange={(e) => setOtroBanco(e.target.value)} autoFocus />}
            </div>
          )}

          {(hayFiado || hayCredito) && clienteInicial && (
            <p className="gris">
              {hayCredito ? 'El crédito' : 'El fiado'} queda a nombre de {clienteInicial.nombre}.
            </p>
          )}

          {hayFinanciera && (
            <div className="cobro-caja">
              <label>
                <span>Nombre de la financiera</span>
                <input list="financieras" value={nombreFin} onChange={(e) => setNombreFin(e.target.value)} placeholder="Ej. iPadLock" />
                <datalist id="financieras">
                  {financieras.map((f) => (
                    <option key={f} value={f} />
                  ))}
                </datalist>
              </label>
              <p className="gris" style={{ marginTop: 8 }}>
                Esta parte no entra a la caja ni a las ganancias hasta que la financiera te pague. Se anota en Deudas → Financiera.
              </p>
              {nombreFin.trim() === '' && <p className="error">Escribe el nombre de la financiera.</p>}
            </div>
          )}

          {hayCredito && (
            <div className="cobro-caja">
              <div className="credito-campos">
                <label>
                  <span>Las cuotas se pagan</span>
                  <select
                    value={frecuencia}
                    onChange={(e) => {
                      const f = e.target.value
                      setFrecuencia(f)
                      const lista = esQuincenal(f) ? plazosQuincenal : plazosMensual
                      setPlazo(lista.includes(esQuincenal(f) ? 24 : 12) ? (esQuincenal(f) ? 24 : 12) : lista[0] || 12)
                      setPrimera(esQuincenal(f) ? sumarDias(aFechaISO(new Date()), 15) : sumarMeses(aFechaISO(new Date()), 1))
                    }}
                  >
                    <option value="mensual">Cada mes</option>
                    <option value="quincenal">Cada 15 días (quincenal)</option>
                  </select>
                </label>
                <label>
                  <span>Plazo (cuotas)</span>
                  <select value={plazo} onChange={(e) => setPlazo(Number(e.target.value))}>
                    {plazos.map((p) => (
                      <option key={p} value={p}>
                        {esQuincenal(frecuencia) ? p + ' quincenas (' + (p % 2 === 0 ? p / 2 + ' meses' : p * 0.5 + ' meses') + ')' : p + ' meses'}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Interés mensual (%){esQuincenal(frecuencia) ? ' · en cada quincena se cobra la mitad' : ''}</span>
                  <select value={tasa} onChange={(e) => setTasa(Number(e.target.value))}>
                    {tasas.map((t) => (
                      <option key={t} value={t}>
                        {t}%
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Primera cuota</span>
                  <input type="date" value={primera} onChange={(e) => setPrimera(e.target.value)} />
                </label>
              </div>
              <div className="lineas" style={{ marginTop: 10 }}>
                <div>
                  Cuota inicial ({Math.round(inicialPct)}%) <strong>{dinero(inicial)}</strong>
                </div>
                <div>
                  Valor financiado <strong>{dinero(num('credito'))}</strong>
                </div>
                <div>
                  Cuota {esQuincenal(frecuencia) ? 'quincenal' : 'mensual'} <strong>{dinero(cuota)}</strong>
                </div>
                <div className="fuerte">
                  Total del crédito ({plazo} cuotas) <strong>{dinero(totalCredito)}</strong>
                </div>
              </div>
              {errorCredito && <p className="error">{errorCredito}</p>}
            </div>
          )}
        </div>

        <aside className="cobro-der">
          <small className="cobro-rotulo">Total a pagar</small>
          <strong className="cobro-total">{dinero(total)}</strong>
          <small className="cobro-rotulo">
            {articulos} {articulos === 1 ? 'artículo' : 'artículos'}
            {clienteInicial ? ` · ${clienteInicial.nombre}` : ''}
          </small>

          <div className="cobro-cuentas">
            {MEDIOS.filter(([k]) => num(k) > 0).map(([k, texto]) => (
              <div key={k}>
                <span>
                  {texto.replace(' (cuotas)', '').replace(' (te paga después)', '')}
                  <button
                    type="button"
                    aria-label={'Quitar ' + texto}
                    onClick={() => {
                      poner(k, '')
                    }}
                  >
                    ✕
                  </button>
                </span>
                <b>{dinero(num(k))}</b>
              </div>
            ))}
            {falta > 0 ? (
              <div className="cobro-falta">
                <span>Falta</span>
                <b>{dinero(falta)}</b>
              </div>
            ) : (
              <div className="cobro-cambio">
                <span>Cambio</span>
                <b>{dinero(cambio)}</b>
              </div>
            )}
          </div>

          {(hayCredito || hayFiado) && falta > 0 && (
            <p className="cobro-aviso">
              Falta cobrar la cuota inicial: {dinero(falta)}.{' '}
              <button type="button" onClick={() => poner('efectivo', String(num('efectivo') + falta))}>
                Cobrarla en efectivo
              </button>
            </p>
          )}
          {exigePin && (
            <p className="cobro-aviso">
              La rebaja pasa el límite permitido.{' '}
              <button type="button" onClick={onAutorizar}>
                Autorizar con PIN del administrador
              </button>
            </p>
          )}
          {pagado > total && cambio > num('efectivo') && <p className="cobro-error">El cambio solo se puede dar en efectivo.</p>}
          {datosListos && !clienteListo && <p className="cobro-error">Marca que el cliente autorizó guardar sus datos.</p>}
          {errorRetoma && <p className="cobro-error">{errorRetoma}</p>}
          {!bancoListo && <p className="cobro-error">Elige el banco de la transferencia.</p>}
          {!datosListos && <p className="cobro-error">Busca o crea el cliente (nombre y cédula).</p>}

          <button type="submit" className="cobro-confirmar" disabled={!valido}>
            Confirmar venta (F9)
          </button>
        </aside>
      </Ventana>
    </div>
  )
}
