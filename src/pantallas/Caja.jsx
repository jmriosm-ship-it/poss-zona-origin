import { useEffect, useMemo, useRef, useState } from 'react'
import Icono from '../componentes/Iconos.jsx'
import Cobro from '../componentes/Cobro.jsx'
import Recibo from '../componentes/Recibo.jsx'
import ElegirImei from '../componentes/ElegirImei.jsx'
import BarraCaja from '../componentes/BarraCaja.jsx'
import CierreCaja from '../componentes/CierreCaja.jsx'
import CajaTurno from '../componentes/CajaTurno.jsx'
import AbrirCajaModal from '../componentes/AbrirCajaModal.jsx'
import SacarCupo from '../componentes/SacarCupo.jsx'
import PagarSueldo from '../componentes/PagarSueldo.jsx'
import DevolucionCaja from '../componentes/DevolucionCaja.jsx'
import SacarDinero from '../componentes/SacarDinero.jsx'
import CajasResumen from '../componentes/CajasResumen.jsx'
import HistorialCierres from '../componentes/HistorialCierres.jsx'
import BuscadorProductos from '../componentes/BuscadorProductos.jsx'
import { activarSonido, pitar, useLector } from '../lector.js'
import { listarCategorias } from '../categorias.js'
import { useProductos, useClientes, useVentas, usePromos, useConfig, useTurnos, registrarVenta, registrarCredito, guardarCliente, recibirRetoma, cotizacionPorCobrar, pedirCobro, marcarCotizacionVendida, registrarAccion } from '../almacen.js'
import { useUsuario, descuentoMaximo } from '../auth.js'
import PedirPinAdmin from '../componentes/PedirPinAdmin.jsx'
import { armarCuotas, cajaDe, dinero, etiquetaNumero, fechaHora, mejorPromo, puntosCliente, siguienteNumero } from '../utils.js'
import { useCajaActual } from '../equipo.js'

const limitar = (n, min, max) => Math.min(max, Math.max(min, n))
const esCampo = (el) => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')

export default function Caja() {
  const productos = useProductos()
  const clientes = useClientes()
  const ventas = useVentas()
  const promos = usePromos()
  const config = useConfig()
  const usuario = useUsuario()
  const puedeSacar = usuario?.rol === 'admin' || usuario?.permisos?.sacarDinero !== false
  const miCaja = useCajaActual()
  const turnos = useTurnos()
  const [noAbrir, setNoAbrir] = useState(false)
  const cajaCerrada = !turnos.some((t) => !t.fechaCierre && cajaDe(t) === miCaja)

  const [buscar, setBuscar] = useState('')
  const [sug, setSug] = useState(-1) // sugerencia resaltada con las flechas
  // Línea nueva del carrito para un producto/variante
  const lineaNueva = (producto, variante) => ({
    productoId: producto.id,
    varianteId: variante.id,
    codigo: variante.codigo || '',
    nombre: producto.nombre,
    categoria: producto.categoria,
    condicion: producto.condicion || '',
    garantiaDias: producto.garantiaDias || 0,
    detalle: [variante.talla, variante.color].filter(Boolean).join(' '),
    precio: producto.precio,
    precioOriginal: producto.precio,
    costo: producto.costo,
    cantidad: 0,
    max: variante.stock,
    ...(producto.porImei ? { imeis: [] } : {}),
  })

  // si vienes de Cotizaciones, el carrito arranca con lo cotizado (y los IMEI que se eligieron)
  const [cotizacion, setCotizacion] = useState(cotizacionPorCobrar)
  const [carrito, setCarrito] = useState(() =>
    (cotizacion?.items || []).flatMap((i) => {
      const producto = productos.find((p) => p.id === i.productoId)
      const variante = producto?.variantes.find((v) => v.id === i.varianteId)
      if (!variante) return []
      return [{ ...lineaNueva(producto, variante), precio: i.precio, cantidad: i.cantidad, ...(producto.porImei ? { imeis: cotizacion.imeis[variante.id] || [] } : {}) }]
    }),
  )
  useEffect(() => void pedirCobro(null), [])
  const [seleccion, setSeleccion] = useState(null) // varianteId de la fila marcada
  const [clienteId, setClienteId] = useState(() => cotizacion?.clienteId || '')
  const [descuento, setDescuento] = useState('')
  const [tipoDesc, setTipoDesc] = useState('%')
  const [usarPuntos, setUsarPuntos] = useState('')
  const [cobrando, setCobrando] = useState(false)
  const [recibo, setRecibo] = useState(null)
  const [elegir, setElegir] = useState(null) // { producto, variante }: ventana para elegir IMEI
  const [catalogo, setCatalogo] = useState(false)
  const [aviso, setAviso] = useState(null) // { texto, error }: lo último que leyó la pistola
  const [cierre, setCierre] = useState(false)
  const [cupoAbierto, setCupoAbierto] = useState(false)
  const [sueldoAbierto, setSueldoAbierto] = useState(false)
  const [devAbierta, setDevAbierta] = useState(false)
  const [salidaAbierta, setSalidaAbierta] = useState(false)
  const [descOk, setDescOk] = useState(0) // descuento autorizado con el PIN del administrador
  const [pidePin, setPidePin] = useState(false)
  const [vista, setVista] = useState('vender') // 'vender' o 'caja' (la caja del día completa)
  const entrada = useRef(null)
  const temporizadorAviso = useRef(null)
  const tiempos = useRef([]) // momentos en que se escribió cada carácter en el buscador: así se sabe si fue la pistola o una persona

  // el pitido solo suena con la pistola, y se puede apagar en Configuración
  useEffect(() => {
    activarSonido(config.sonidoLector !== false)
  }, [config.sonidoLector])

  // la pistola escribe el código entero en una ráfaga; una persona teclea mucho más lento
  function vinoDeLaPistola() {
    const t = tiempos.current
    if (t.length < 4) return false
    return (t[t.length - 1] - t[0]) / (t.length - 1) < 50
  }

  function avisar(texto, error = false) {
    setAviso({ texto, error })
    clearTimeout(temporizadorAviso.current)
    temporizadorAviso.current = setTimeout(() => setAviso(null), 3500)
  }

  const filas = useMemo(
    () => productos.flatMap((producto) => producto.variantes.map((variante) => ({ producto, variante }))),
    [productos],
  )
  const q = buscar.trim().toLowerCase()
  const categorias = listarCategorias(productos, config.categorias).filter((c) => c.productos > 0)
  // sugerencias mientras se escribe
  const sugerencias = q
    ? filas
        .filter(
          ({ producto, variante }) =>
            producto.nombre.toLowerCase().includes(q) ||
            producto.categoria.toLowerCase().includes(q) ||
            variante.codigo.toLowerCase().includes(q) ||
            (variante.imeis || []).some((m) => m.toLowerCase().includes(q)),
        )
        .slice(0, 8)
    : []

  const cliente = clientes.find((c) => c.id === clienteId) || null
  const puntosDisponibles = cliente ? puntosCliente(cliente.id, ventas) : 0
  const etiquetaTicket = etiquetaNumero(siguienteNumero(ventas, miCaja), miCaja)

  // Promociones automáticas, descuento manual y puntos
  const lineas = carrito.map((i) => ({ ...i, promo: mejorPromo(i, promos) }))
  const articulos = carrito.reduce((s, i) => s + i.cantidad, 0)
  const subtotal = carrito.reduce((s, i) => s + i.precio * i.cantidad, 0)
  const descPromo = lineas.reduce((s, l) => s + l.promo.valor, 0)
  const base = subtotal - descPromo
  const d = Number(descuento) || 0
  const descManual = limitar(Math.round(tipoDesc === '%' ? (base * d) / 100 : d), 0, base)
  // rebaja de precio por producto (se hace al cobrar): cuenta junto con el descuento para el límite del trabajador
  const rebaja = carrito.reduce((s, i) => s + Math.max(0, (i.precioOriginal ?? i.precio) - i.precio) * i.cantidad, 0)
  const subtotalNormal = carrito.reduce((s, i) => s + (i.precioOriginal ?? i.precio) * i.cantidad, 0)
  const limiteDesc = Math.round((subtotalNormal * descuentoMaximo(usuario)) / 100)
  const exigePin = descManual + rebaja > limiteDesc && descManual + rebaja > descOk
  const cambiarPrecio = (id, valor) => setCarrito((c) => c.map((i) => (i.varianteId === id ? { ...i, precio: limitar(Math.round(Number(valor) || 0), 0, i.precioOriginal ?? i.precio) } : i)))
  // el administrador escribe su PIN en una ventana (la app de escritorio no permite prompt)
  function descuentoAutorizado() {
    setDescOk(descManual + rebaja)
    setPidePin(false)
    registrarAccion('Descuento autorizado con PIN de administrador', '$' + (descManual + rebaja) + ' en un ticket de $' + subtotalNormal)
  }
  const maxPuntos = config.valorPunto > 0 ? Math.floor((base - descManual) / config.valorPunto) : 0
  const puntosUsados = limitar(Math.floor(Number(usarPuntos) || 0), 0, Math.min(puntosDisponibles, maxPuntos))
  const descPuntos = puntosUsados * config.valorPunto
  const total = base - descManual - descPuntos
  const descuentoTotal = descPromo + descManual + descPuntos

  // Atajos: F2 busca, F3 catálogo, F9 cobra, Supr quita el artículo marcado, Esc limpia la búsqueda
  useEffect(() => {
    function tecla(e) {
      if (vista !== 'vender') return
      if (e.key === 'F2') {
        e.preventDefault()
        entrada.current?.focus()
      }
      // Ctrl + (más): un trabajador saca algo contra su cupo
      if ((e.ctrlKey || e.metaKey) && (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') && !cobrando && !recibo) {
        e.preventDefault()
        setCupoAbierto(true)
      }
      // Ctrl L: devolución de dinero
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l' && !cobrando && !recibo) {
        e.preventDefault()
        setDevAbierta(true)
      }
      // Ctrl G: sacar dinero de la caja (pago a proveedor u otro motivo)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g' && puedeSacar && !cobrando && !recibo) {
        e.preventDefault()
        setSalidaAbierta(true)
      }
      // Ctrl M: pagar sueldo (solo el administrador)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'm' && usuario?.rol === 'admin' && !cobrando && !recibo) {
        e.preventDefault()
        setSueldoAbierto(true)
      }
      if (e.key === 'F3' && !cobrando && !recibo) {
        e.preventDefault()
        setCatalogo(true)
      }
      if (e.key === 'F9' && carrito.length && !recibo) {
        e.preventDefault()
        setCobrando(true)
      }
      if (e.key === 'Delete' && !esCampo(e.target) && seleccion && !cobrando && !recibo && !catalogo && !elegir) {
        e.preventDefault()
        quitarLinea(seleccion)
      }
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  })

  const imeisEnCarrito = (varianteId) => carrito.find((i) => i.varianteId === varianteId)?.imeis || []
  const disponiblesDe = (variante) => (variante.imeis || []).filter((m) => !imeisEnCarrito(variante.id).includes(m))

  // Equipos controlados por IMEI: se agregan las unidades elegidas a la línea de esa variante
  function agregarImeis(producto, variante, imeis) {
    const existe = carrito.some((i) => i.varianteId === variante.id)
    const base = existe ? carrito : [...carrito, lineaNueva(producto, variante)]
    setCarrito(
      base.map((i) => {
        if (i.varianteId !== variante.id) return i
        const lista = [...(i.imeis || []), ...imeis.filter((m) => !(i.imeis || []).includes(m))]
        return { ...i, imeis: lista, cantidad: lista.length }
      }),
    )
    setSeleccion(variante.id)
  }

  function agregar({ producto, variante }, imeiExacto) {
    if (producto.porImei) {
      if (imeiExacto) return agregarImeis(producto, variante, [imeiExacto])
      return setElegir({ producto, variante })
    }
    const enCarrito = carrito.find((i) => i.varianteId === variante.id)
    if ((enCarrito?.cantidad || 0) >= variante.stock) return alert('No hay más unidades en stock de esta variante.')
    if (enCarrito) {
      setCarrito(carrito.map((i) => (i.varianteId === variante.id ? { ...i, cantidad: i.cantidad + 1 } : i)))
    } else {
      setCarrito([...carrito, { ...lineaNueva(producto, variante), cantidad: 1 }])
    }
    setSeleccion(variante.id)
  }

  function cambiarCantidad(id, delta) {
    const linea = carrito.find((i) => i.varianteId === id)
    // equipos con IMEI: "+" abre la lista para elegir otro; "−" quita el último
    if (linea?.imeis) {
      if (delta > 0) {
        const fila = filas.find((f) => f.variante.id === id)
        if (fila) setElegir({ producto: fila.producto, variante: fila.variante })
        return
      }
      const lista = linea.imeis.slice(0, -1)
      return setCarrito(carrito.flatMap((i) => (i.varianteId !== id ? [i] : lista.length ? [{ ...i, imeis: lista, cantidad: lista.length }] : [])))
    }
    setCarrito(
      carrito.flatMap((i) => {
        if (i.varianteId !== id) return [i]
        const c = i.cantidad + delta
        if (c <= 0) return []
        if (c > i.max) return [i]
        return [{ ...i, cantidad: c }]
      }),
    )
  }

  function quitarImei(id, imei) {
    setCarrito(
      carrito.flatMap((i) => {
        if (i.varianteId !== id) return [i]
        const lista = i.imeis.filter((m) => m !== imei)
        return lista.length ? [{ ...i, imeis: lista, cantidad: lista.length }] : []
      }),
    )
  }

  function quitarLinea(id) {
    setCarrito((c) => c.filter((i) => i.varianteId !== id))
    setSeleccion(null)
  }

  function cancelarVenta() {
    if (carrito.length === 0) return
    if (!confirm('¿Cancelar esta venta? Se vacía la lista.')) return
    setCarrito([])
    setCotizacion(null)
    setDescuento('')
    setUsarPuntos('')
    setClienteId('')
    setSeleccion(null)
    entrada.current?.focus()
  }

  // Un código leído (con la pistola o escrito): puede ser un IMEI / serial o un código de barras exacto
  function procesarCodigo(texto) {
    const c = texto.trim().toLowerCase()
    if (!c) return false
    const porImei = filas.find((f) => (f.variante.imeis || []).some((m) => m.toLowerCase() === c))
    if (porImei) {
      const imei = porImei.variante.imeis.find((m) => m.toLowerCase() === c)
      if (imeisEnCarrito(porImei.variante.id).includes(imei)) {
        avisar('Ese equipo ya está en la venta', true)
        return false
      }
      agregar(porImei, imei)
      avisar(`${porImei.producto.nombre} ${porImei.variante.talla} · IMEI ${imei.slice(-6)}`)
      return true
    }
    const exacto = filas.find((f) => f.variante.codigo && f.variante.codigo.toLowerCase() === c)
    if (exacto) {
      if (exacto.variante.stock === 0) {
        avisar(`${exacto.producto.nombre}: agotado`, true)
        return false
      }
      agregar(exacto)
      avisar(`${exacto.producto.nombre} ${[exacto.variante.talla, exacto.variante.color].filter(Boolean).join(' ')}`)
      return true
    }
    avisar(`Código no encontrado: ${texto.trim()}`, true)
    return false
  }

  // Teclas en la búsqueda: flechas para elegir una sugerencia, Enter para agregar, Esc para limpiar
  function alTeclear(e) {
    if (e.key === 'ArrowDown' && sugerencias.length) {
      e.preventDefault()
      return setSug((s) => Math.min(sugerencias.length - 1, s + 1))
    }
    if (e.key === 'ArrowUp' && sugerencias.length) {
      e.preventDefault()
      return setSug((s) => Math.max(-1, s - 1))
    }
    if (e.key === 'Escape') {
      setBuscar('')
      return setSug(-1)
    }
    if (e.key !== 'Enter' || !q) return
    const pistola = vinoDeLaPistola()
    tiempos.current = []
    // una sugerencia marcada con las flechas
    if (sug >= 0 && sugerencias[sug]) {
      const f = sugerencias[sug]
      if (f.variante.stock === 0) return pistola && pitar(false)
      agregar(f)
      setBuscar('')
      return setSug(-1)
    }
    // un código leído por la pistola o escrito completo
    if (procesarCodigo(buscar)) {
      if (pistola) pitar(true)
      setBuscar('')
      return setSug(-1)
    }
    // si solo hay una coincidencia, se agrega
    const unica = sugerencias.length === 1 ? sugerencias[0] : null
    if (unica && unica.variante.stock > 0) {
      agregar(unica)
      setBuscar('')
    } else if (pistola) pitar(false)
  }

  // La pistola funciona desde cualquier parte de la Caja, aunque el cursor no esté en la búsqueda
  useLector(procesarCodigo, !cobrando && !recibo && !elegir && !catalogo && !cupoAbierto && !sueldoAbierto && !devAbierta && !salidaAbierta && vista === 'vender')

  function confirmarVenta(pagos, cambio, clienteVenta, credito, extra) {
    // crea el cliente o actualiza su ficha con lo que se escribió al cobrar
    if (clienteVenta) guardarCliente(clienteVenta)
    const plan = credito ? armarCuotas(credito.financiado, credito.plazo, credito.tasa, credito.primeraFecha, credito.frecuencia) : null
    const venta = registrarVenta({
      items: carrito.map(({ max, ...resto }) => resto),
      subtotal,
      descuento: descuentoTotal,
      descuentoPromo: descPromo,
      total,
      pagos,
      cambio,
      puntosUsados,
      puntosGanados: clienteVenta ? Math.floor((total / 1000) * config.puntosPorMil) : 0,
      ...(clienteVenta ? { clienteId: clienteVenta.id } : {}),
      clienteNombre: clienteVenta?.nombre || extra.clienteNombre,
      clienteCedula: extra.clienteCedula,
      clienteTelefono: extra.clienteTelefono,
      clienteCorreo: extra.clienteCorreo,
      ...(extra.facturaElectronica ? { facturaElectronica: extra.facturaElectronica } : {}),
      ...(plan
        ? { credito: { plazo: credito.plazo, tasa: credito.tasa, cuotaValor: plan.cuotaValor, totalCredito: plan.totalCredito, cuotaInicial: credito.cuotaInicial, primeraFecha: credito.primeraFecha, frecuencia: credito.frecuencia || 'mensual' } }
        : {}),
      ...(extra.financieraNombre ? { financieraNombre: extra.financieraNombre } : {}),
      ...(extra.retoma ? { retoma: extra.retoma } : {}),
      vendedorId: usuario?.id,
      vendedorNombre: usuario?.nombre,
    })
    // el equipo recibido en retoma queda en el inventario, listo para vender
    if (extra.retoma) recibirRetoma(extra.retoma)
    if (cotizacion && venta.items.some((i) => cotizacion.items.some((c) => c.varianteId === i.varianteId))) marcarCotizacionVendida(cotizacion.id, venta.id)
    setCotizacion(null)
    if (plan) {
      registrarCredito(venta, {
        clienteId: clienteVenta.id,
        clienteNombre: clienteVenta.nombre,
        clienteCedula: clienteVenta.cedula || '',
        clienteTelefono: clienteVenta.telefono || '',
        financiado: credito.financiado,
        cuotaInicial: credito.cuotaInicial,
        plazo: credito.plazo,
        tasa: credito.tasa,
        frecuencia: credito.frecuencia || 'mensual',
        ...plan,
      })
    }
    setCarrito([])
    setDescuento('')
    setUsarPuntos('')
    setClienteId('')
    setSeleccion(null)
    setCobrando(false)
    setRecibo(venta)
  }

  return (
    <div className="caja-pantalla">
      {cajaCerrada && !noAbrir && vista === 'vender' && !recibo && <AbrirCajaModal onCerrar={() => setNoAbrir(true)} />}
      {aviso && <div className={'aviso-lector' + (aviso.error ? ' error' : '')}>{aviso.texto}</div>}

      <div className="caja-top">
        <div className="segmentos">
          <button className={vista === 'vender' ? 'activo' : ''} onClick={() => setVista('vender')}>
            Vender
          </button>
          <button className={vista === 'caja' ? 'activo' : ''} onClick={() => setVista('caja')}>
            Caja del día
          </button>
        </div>
        {vista === 'vender' && <BarraCaja onCerrar={() => setCierre(true)} />}
      </div>

      {vista === 'caja' && (
        <div className="caja-scroll">
          {usuario?.rol === 'admin' && <CajasResumen />}
          <CajaTurno />
          {usuario?.rol === 'admin' && <HistorialCierres />}
        </div>
      )}

      {vista === 'vender' && (
        <div className="ticket-pos">
          <div className="caja-cab">
            <div className="caja-cliente">
              <select
                value={clienteId}
                onChange={(e) => {
                  setClienteId(e.target.value)
                  setUsarPuntos('')
                }}
                aria-label="Cliente"
              >
                <option value="">CONSUMIDOR FINAL</option>
                {clientes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
              <div>
                <small>Puntos</small>
                <b>{puntosDisponibles}</b>
              </div>
              <div>
                <small>No.</small>
                <b>{etiquetaTicket}</b>
              </div>
            </div>
            <div className="caja-nombre">
              <strong>{config.negocio}</strong>
              <span>{new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
            </div>
            <div className="caja-numero">
              <small>Caja</small>
              {miCaja.replace(/^caja\s*/i, '') || miCaja}
            </div>
          </div>

          <div className="ticket-busca">
            <div className="busca-caja">
              <label className="buscar">
                <Icono nombre="buscar" tam={18} />
                <input
                  ref={entrada}
                  autoFocus
                  placeholder="Código de barras, IMEI o nombre del producto (F2)"
                  value={buscar}
                  onChange={(e) => {
                    tiempos.current = e.target.value ? [...tiempos.current.slice(-40), performance.now()] : []
                    setBuscar(e.target.value)
                    setSug(-1)
                  }}
                  onKeyDown={alTeclear}
                />
              </label>
              {sugerencias.length > 0 && (
                <div className="sugerencias">
                  {sugerencias.map((f, n) => (
                    <button
                      key={f.variante.id}
                      className={'sug-item' + (n === sug ? ' activo' : '')}
                      disabled={f.variante.stock === 0}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        agregar(f)
                        setBuscar('')
                        setSug(-1)
                        entrada.current?.focus()
                      }}
                    >
                      <span>
                        <strong>{f.producto.nombre}</strong>{' '}
                        <small className="gris">{[f.variante.talla, f.variante.color].filter(Boolean).join(' ')}</small>
                      </span>
                      <span>
                        <b>{dinero(f.producto.precio)}</b>{' '}
                        <small className={f.variante.stock <= f.variante.minimo ? 'bajo-txt' : 'gris'}>
                          {f.variante.stock === 0 ? 'Agotado' : `Stock ${f.variante.stock}`}
                        </small>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="ticket-tabla">
            <img className="caja-marca" src="./logo-portada.png" alt="" />
            <table className="tabla-venta">
              <thead>
                <tr>
                  <th style={{ width: 40 }}>#</th>
                  <th style={{ width: 130 }}>Código</th>
                  <th>Descripción del producto</th>
                  <th style={{ width: 120 }}>Precio</th>
                  <th style={{ width: 130 }}>Cantidad</th>
                  <th style={{ width: 110 }}>Desc.</th>
                  <th style={{ width: 130 }}>Importe</th>
                  <th style={{ width: 40 }} />
                </tr>
              </thead>
              <tbody>
                {lineas.map((i, n) => (
                  <tr key={i.varianteId} className={seleccion === i.varianteId ? 'sel' : ''} onClick={() => setSeleccion(i.varianteId)}>
                    <td>{n + 1}</td>
                    <td className="gris">{i.codigo || '—'}</td>
                    <td>
                      <strong>{i.nombre}</strong>
                      {i.detalle && <small className="gris"> {i.detalle}</small>}
                      {(i.imeis || []).map((m) => (
                        <small className="imei-txt" key={m}>
                          IMEI {m}{' '}
                          <button className="chip-x" onClick={(e) => { e.stopPropagation(); quitarImei(i.varianteId, m) }} aria-label={`Quitar ${m}`}>
                            ✕
                          </button>
                        </small>
                      ))}
                      {i.garantiaDias > 0 && <small className="garantia-txt">Garantía {i.garantiaDias} días</small>}
                      {i.promo.valor > 0 && <small className="promo-txt">{i.promo.nombre}</small>}
                    </td>
                    <td>{dinero(i.precio)}</td>
                    <td>
                      <div className="cantidad">
                        <button onClick={(e) => { e.stopPropagation(); cambiarCantidad(i.varianteId, -1) }}>−</button>
                        <span>{i.cantidad}</span>
                        <button onClick={(e) => { e.stopPropagation(); cambiarCantidad(i.varianteId, 1) }}>+</button>
                      </div>
                    </td>
                    <td>{i.promo.valor > 0 ? <span className="promo-txt">− {dinero(i.promo.valor)}</span> : '—'}</td>
                    <td>
                      <strong>{dinero(i.precio * i.cantidad - i.promo.valor)}</strong>
                    </td>
                    <td>
                      <button className="boton-icono" onClick={(e) => { e.stopPropagation(); quitarLinea(i.varianteId) }} aria-label="Quitar artículo">
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {carrito.length === 0 && (
              <div className="vacio">
                {productos.length === 0
                  ? 'No hay productos. Créalos primero en Inventario.'
                  : 'Escanea un código, escribe el nombre o abre el catálogo para agregar el primer producto.'}
              </div>
            )}
          </div>

          <div className="caja-datos">
            <span>
              Ítems <b>{lineas.length}</b>
            </span>
            <span>
              Unidades <b>{articulos}</b>
            </span>
            <label>
              Descuento
              <input type="number" min="0" value={descuento} onChange={(e) => setDescuento(e.target.value)} placeholder="0" />
              <select value={tipoDesc} onChange={(e) => setTipoDesc(e.target.value)} aria-label="Tipo de descuento">
                <option value="%">%</option>
                <option value="$">$</option>
              </select>
            </label>
            {cliente && puntosDisponibles > 0 && (
              <label>
                Usar puntos
                <input type="number" min="0" value={usarPuntos} onChange={(e) => setUsarPuntos(e.target.value)} placeholder="0" />
              </label>
            )}
            {descuentoTotal > 0 && (
              <span>
                Subtotal <b>{dinero(subtotal)}</b> · rebaja <b>− {dinero(descuentoTotal)}</b>
              </span>
            )}
            {exigePin && (
              <button type="button" className="enlace" onClick={() => setPidePin(true)}>
                Descuento sobre el {descuentoMaximo(usuario)}%: autorizar con PIN
              </button>
            )}
            <span className="atiende">
              Atiende: <b>{usuario?.nombre}</b>
            </span>
          </div>

          <div className="caja-total">
            <span>Total</span>
            <strong>{dinero(total)}</strong>
          </div>

          <div className="caja-teclas">
            {[
              ['F3', 'Catálogo', () => setCatalogo(true)],
              ['Ctrl +', 'Cupo', () => setCupoAbierto(true)],
              ['Ctrl L', 'Devolución', () => setDevAbierta(true)],
              ...(puedeSacar ? [['Ctrl G', 'Sacar dinero', () => setSalidaAbierta(true)]] : []),
              ...(usuario?.rol === 'admin' ? [['Ctrl M', 'Pagar sueldo', () => setSueldoAbierto(true)]] : []),
              ['Supr', 'Quitar', () => seleccion && quitarLinea(seleccion), !seleccion],
              ['', 'Cancelar venta', cancelarVenta, carrito.length === 0],
            ].map(([tecla, texto, accion, apagada]) => (
              <button type="button" key={texto} disabled={apagada} onClick={accion}>
                <kbd>{tecla || '—'}</kbd>
                {texto}
              </button>
            ))}
            <button type="button" className="cobrar" disabled={carrito.length === 0} onClick={() => setCobrando(true)}>
              <kbd>F9</kbd>
              Cobrar
            </button>
          </div>
        </div>
      )}

      {cierre && <CierreCaja onTerminar={() => setCierre(false)} />}
      {catalogo && <BuscadorProductos filas={filas} categorias={categorias} onElegir={agregar} onCerrar={() => setCatalogo(false)} />}
      {elegir && (
        <ElegirImei
          titulo={`${elegir.producto.nombre} ${[elegir.variante.talla, elegir.variante.color].filter(Boolean).join(' ')}`}
          disponibles={disponiblesDe(elegir.variante)}
          onAgregar={(imeis) => {
            agregarImeis(elegir.producto, elegir.variante, imeis)
            setElegir(null)
          }}
          onCerrar={() => setElegir(null)}
        />
      )}
      {pidePin && <PedirPinAdmin detalle={'Este descuento pasa el límite de ' + descuentoMaximo(usuario) + '%. Pide al administrador que escriba su PIN.'} onOk={descuentoAutorizado} onCancelar={() => setPidePin(false)} />}
      {cupoAbierto && <SacarCupo onCerrar={() => setCupoAbierto(false)} />}
      {sueldoAbierto && <PagarSueldo onCerrar={() => setSueldoAbierto(false)} />}
      {devAbierta && <DevolucionCaja onCerrar={() => setDevAbierta(false)} />}
      {salidaAbierta && <SacarDinero onCerrar={() => setSalidaAbierta(false)} />}
      {cobrando && (
        <Cobro
          total={total}
          ticket={etiquetaTicket}
          articulos={articulos}
          clienteInicial={cliente}
          lineas={carrito}
          onPrecio={cambiarPrecio}
          exigePin={exigePin}
          onAutorizar={() => setPidePin(true)}
          onCancelar={() => setCobrando(false)}
          onConfirmar={confirmarVenta}
        />
      )}
      {recibo && (
        <Recibo
          venta={recibo}
          onCerrar={() => {
            setRecibo(null)
            setTimeout(() => entrada.current?.focus(), 0)
          }}
        />
      )}
    </div>
  )
}
