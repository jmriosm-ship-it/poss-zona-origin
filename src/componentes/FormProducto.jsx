import { useState } from 'react'
import Icono from './Iconos.jsx'
import Ventana from './Ventana.jsx'
import HistorialProducto from './HistorialProducto.jsx'
import { useConfig, useProductos, useProveedores } from '../almacen.js'
import { useUsuario } from '../auth.js'
import { dinero, imeiConDigitoValido, normalizarSerial, nuevoId, serialValido } from '../utils.js'

export const CONDICIONES = ['Nuevo', 'Open box', 'Usado']

const variantVacia = () => ({ id: nuevoId(), talla: '', color: '', codigo: '', stock: 0, minimo: 1, imeis: [] })

// Qué se está creando: pone la categoría y solo pide IMEI / serial a lo que lo tiene
const TIPOS_PRODUCTO = [
  ['Celular', 'iPhone', true],
  ['Reloj', 'AppleWatch', true],
  ['Cargador original', 'Cargadores', true],
  ['Cargador genérico', 'Cargadores', false],
  ['Audífonos', 'Audífonos', true],
]

// Lista de IMEI / seriales de una variante: se escribe o se escanea y se da Enter
function GestorImeis({ imeis, onCambiar, ocupados }) {
  const [texto, setTexto] = useState('')
  const [error, setError] = useState('')

  function agregar() {
    const s = normalizarSerial(texto)
    if (!s) return
    if (!serialValido(s)) return setError('Debe tener entre 8 y 17 letras o números (un IMEI tiene 15 dígitos).')
    if (imeis.includes(s) || ocupados.has(s)) return setError('Ese IMEI / serial ya está registrado en el inventario.')
    if (!imeiConDigitoValido(s) && !confirm('Este IMEI no parece válido (falla el dígito de control). ¿Agregarlo igual?')) return
    onCambiar([...imeis, s])
    setTexto('')
    setError('')
  }

  return (
    <div className="imeis">
      <div className="inline-form">
        <input
          placeholder="IMEI o serial: escribe o escanea y da Enter"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              agregar()
            }
          }}
        />
        <button type="button" className="btn chico" onClick={agregar}>
          Agregar
        </button>
      </div>
      {error && <p className="error" style={{ marginTop: 4 }}>{error}</p>}
      {imeis.length > 0 && (
        <div className="chips" style={{ marginTop: 6 }}>
          {imeis.map((m) => (
            <span className="chip" key={m}>
              {m}{' '}
              <button type="button" className="chip-x" onClick={() => onCambiar(imeis.filter((x) => x !== m))} aria-label={`Quitar ${m}`}>
                ✕
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

// Ventana para crear o editar un producto con sus variantes (capacidad y color)
export default function FormProducto({ producto, categoriaInicial = '', proveedorInicial = '', sinUnidades = false, onGuardar, onCerrar }) {
  const productos = useProductos()
  const esAdmin = useUsuario()?.rol === 'admin' // el costo solo lo ve y lo cambia el administrador
  const CATEGORIAS = useConfig().categorias
  const [p, setP] = useState(
    producto || {
      id: nuevoId(),
      nombre: '',
      categoria: categoriaInicial,
      marca: '',
      condicion: 'Nuevo',
      garantiaDias: '',
      porImei: /iphone|celular|macbook|watch/i.test(categoriaInicial),
      costo: '',
      precio: '',
      proveedor: proveedorInicial,
      variantes: [variantVacia()],
    },
  )
  const [error, setError] = useState('')
  const [pestana, setPestana] = useState('Precios')
  const [verHistorial, setVerHistorial] = useState(false)
  const proveedores = useProveedores()
  const editando = productos.some((o) => o.id === p.id)
  const ganancia = Number(p.precio) - Number(p.costo)
  const unidades = p.variantes.reduce((s, v) => s + (p.porImei ? (v.imeis || []).length : Number(v.stock) || 0), 0)

  // copia del producto para crear uno parecido: sin códigos, sin IMEI y sin unidades
  function clonar() {
    setP((x) => ({ ...x, id: nuevoId(), nombre: x.nombre + ' (copia)', variantes: x.variantes.map((v) => ({ ...v, id: nuevoId(), codigo: '', stock: 0, imeis: [] })) }))
    setPestana('Precios')
  }

  const cambiar = (campo, valor) => setP((x) => ({ ...x, [campo]: valor }))
  const cambiarVar = (id, campo, valor) =>
    setP((x) => ({ ...x, variantes: x.variantes.map((v) => (v.id === id ? { ...v, [campo]: valor } : v)) }))
  const quitarVar = (id) => setP((x) => ({ ...x, variantes: x.variantes.filter((v) => v.id !== id) }))

  // IMEI de otros productos y de las demás variantes de este formulario
  const ocupadosPor = (varianteId) =>
    new Set([
      ...productos.filter((o) => o.id !== p.id).flatMap((o) => o.variantes.flatMap((v) => v.imeis || [])),
      ...p.variantes.filter((v) => v.id !== varianteId).flatMap((v) => v.imeis || []),
    ])

  // Al escribir una categoría de equipos, se sugiere controlar por IMEI (solo en productos nuevos)
  function cambiarCategoria(valor) {
    setP((x) => ({ ...x, categoria: valor, porImei: producto ? x.porImei : /iphone|celular|macbook|watch/i.test(valor) ? true : x.porImei }))
  }

  function guardar(e) {
    e.preventDefault()
    if (!p.nombre.trim()) return setError('Escribe el nombre del producto.')
    if (!(Number(p.precio) > 0)) return setError('El precio de venta debe ser mayor a 0.')
    if (p.variantes.length === 0) return setError('Agrega al menos una variante (capacidad/color).')
    onGuardar({
      ...p,
      nombre: p.nombre.trim(),
      categoria: p.categoria.trim(),
      costo: Number(p.costo) || 0,
      precio: Number(p.precio),
      garantiaDias: Math.max(0, Math.round(Number(p.garantiaDias) || 0)),
      variantes: p.variantes.map((v) => {
        const imeis = p.porImei ? v.imeis || [] : []
        return {
          ...v,
          talla: v.talla.trim(),
          color: v.color.trim(),
          codigo: v.codigo.trim(),
          imeis,
          stock: p.porImei ? imeis.length : Math.max(0, Math.round(Number(v.stock) || 0)),
          minimo: Math.max(0, Math.round(Number(v.minimo) || 0)),
        }
      }),
    })
  }

  return (
    <div className="fondo-modal">
      <Ventana
        como="form"
        clase="mixta"
        titulo={editando ? 'Editar producto' : 'Nuevo producto'}
        onCerrar={onCerrar}
        onSubmit={guardar}
        pie={
          <>
            {editando && (
              <button type="button" className="btn" onClick={clonar}>
                Clonar
              </button>
            )}
            {editando && esAdmin && (
              <button type="button" className="btn" onClick={() => setVerHistorial(true)}>
                Historial
              </button>
            )}
            {error && <span className="ventana-error">{error}</span>}
            <button type="button" className="btn ventana-ultimo" onClick={onCerrar}>
              Cancelar
            </button>
            <button type="submit" className="btn principal-v">
              Guardar producto
            </button>
          </>
        }
      >
        <nav className="ventana-menu">
          {['Precios', 'Características', 'Variantes y stock'].map((t) => (
            <button type="button" key={t} className={pestana === t ? 'activo' : ''} onClick={() => setPestana(t)}>
              {t}
            </button>
          ))}
        </nav>
        <div className="ventana-hoja">
          {pestana === 'Precios' && (
            <>
              {!editando && (
                <div className="tipos-producto">
                  <span>¿Qué vas a crear?</span>
                  {TIPOS_PRODUCTO.map(([texto, categoria, porImei]) => (
                    <button type="button" key={texto} className={p.categoria === categoria && (categoria !== 'Cargadores' || p.porImei === porImei) ? 'activo' : ''} onClick={() => setP((x) => ({ ...x, categoria, porImei }))}>
                      {texto}
                    </button>
                  ))}
                  <small className="gris">{p.porImei ? 'Pide IMEI / serial en «Variantes y stock».' : 'No pide IMEI: solo pones cuántas unidades hay.'}</small>
                </div>
              )}
              <div className="campos">
                <label className="ancho">
                  <span>Nombre / modelo</span>
                  <input value={p.nombre} onChange={(e) => cambiar('nombre', e.target.value)} placeholder="Ej: iPhone 15 Pro Max" autoFocus />
                </label>
                <label className="ancho">
                  <span>Proveedor</span>
                  <input list="proveedores-zo" value={p.proveedor || ''} onChange={(e) => cambiar('proveedor', e.target.value)} placeholder="Nombre del proveedor" />
                  <datalist id="proveedores-zo">
                    {proveedores.map((x) => (
                      <option key={x.id} value={x.nombre} />
                    ))}
                  </datalist>
                </label>
              </div>
              <div className="campos grandes">
                {esAdmin && (
                  <label>
                    <span>Costo (lo que te costó)</span>
                    <input type="number" min="0" value={p.costo} onChange={(e) => cambiar('costo', e.target.value)} />
                  </label>
                )}
                <label>
                  <span>Precio de venta</span>
                  <input type="number" min="0" value={p.precio} onChange={(e) => cambiar('precio', e.target.value)} />
                </label>
              </div>
              <div className="ventana-gana">
                {esAdmin && (
                  <>
                    <div>
                      <span>Ganancia por unidad</span>
                      <b>{dinero(ganancia > 0 ? ganancia : 0)}</b>
                    </div>
                    <div>
                      <span>Margen</span>
                      <b>{Number(p.costo) > 0 && ganancia > 0 ? Math.round((ganancia * 100) / Number(p.costo)) + ' %' : '—'}</b>
                    </div>
                  </>
                )}
                <div>
                  <span>En tienda</span>
                  <b>{unidades}</b>
                  {sinUnidades && <small className="gris">Las unidades las suma la compra</small>}
                </div>
              </div>
            </>
          )}
          {pestana === 'Características' && (
            <div className="campos">
              <label>
                <span>Categoría</span>
                <input list="categorias-zo" value={p.categoria} onChange={(e) => cambiarCategoria(e.target.value)} placeholder="iPhone, Perfume, Accesorio…" />
                <datalist id="categorias-zo">
                  {CATEGORIAS.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </label>
              <label>
                <span>Marca</span>
                <input value={p.marca} onChange={(e) => cambiar('marca', e.target.value)} placeholder="Apple, Chevignon…" />
              </label>
              <label>
                <span>Condición</span>
                <select value={p.condicion || 'Nuevo'} onChange={(e) => cambiar('condicion', e.target.value)}>
                  {CONDICIONES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Garantía (días, 0 = sin garantía)</span>
                <input type="number" min="0" value={p.garantiaDias} onChange={(e) => cambiar('garantiaDias', e.target.value)} placeholder="Ej: 365" />
              </label>
              <label className="ancho casilla">
                <input type="checkbox" checked={!!p.porImei} onChange={(e) => cambiar('porImei', e.target.checked)} />
                <span>Controlar cada equipo por IMEI / serial (recomendado para celulares, MacBook y relojes)</span>
              </label>
            </div>
          )}
          {pestana === 'Variantes y stock' && (
            <>
              <div className="var-cab">
                <span>Capacidad</span>
                <span>Color</span>
                <span>Código de barras</span>
                <span>{p.porImei ? 'Unidades' : 'Stock'}</span>
                <span>Mínimo</span>
                <span />
              </div>
              {p.variantes.map((v) => (
                <div className="var-bloque" key={v.id}>
                  <div className="var-fila">
                    <input value={v.talla} onChange={(e) => cambiarVar(v.id, 'talla', e.target.value)} placeholder="Capacidad: 128GB" />
                    <input value={v.color} onChange={(e) => cambiarVar(v.id, 'color', e.target.value)} placeholder="Color: Negro" />
                    <input
                      value={v.codigo}
                      onChange={(e) => cambiarVar(v.id, 'codigo', e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} // el lector manda Enter: que no guarde el formulario
                      placeholder="Código de barras (escanéalo aquí)"
                    />
                    {p.porImei ? (
                      <span className="gris centrado">{(v.imeis || []).length} uds</span>
                    ) : (
                      <input type="number" min="0" value={v.stock} disabled={sinUnidades} onChange={(e) => cambiarVar(v.id, 'stock', e.target.value)} title="Stock" />
                    )}
                    <input type="number" min="0" value={v.minimo} onChange={(e) => cambiarVar(v.id, 'minimo', e.target.value)} title="Mínimo" />
                    <button type="button" className="boton-icono" onClick={() => quitarVar(v.id)} aria-label="Quitar variante">
                      ✕
                    </button>
                  </div>
                  {p.porImei && !sinUnidades && <GestorImeis imeis={v.imeis || []} onCambiar={(l) => cambiarVar(v.id, 'imeis', l)} ocupados={ocupadosPor(v.id)} />}
                </div>
              ))}
              <button type="button" className="btn chico" onClick={() => setP((x) => ({ ...x, variantes: [...x.variantes, variantVacia()] }))}>
                <Icono nombre="mas" tam={14} /> Agregar variante
              </button>
              <p className="gris" style={{ marginTop: 8 }}>
                Columnas: capacidad · color · código de barras · {p.porImei ? 'unidades (salen de la lista de IMEI)' : 'stock'} · mínimo para avisar.
              </p>
            </>
          )}
        </div>
      </Ventana>
      {verHistorial && <HistorialProducto producto={p} onCerrar={() => setVerHistorial(false)} />}
    </div>
  )
}
