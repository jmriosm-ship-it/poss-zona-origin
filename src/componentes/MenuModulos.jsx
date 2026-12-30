import { useEffect, useState } from 'react'
import Icono from './Iconos.jsx'
import { nombreRol, puede } from '../auth.js'
import { abrirVisor } from '../visor.js'
import { MENU } from '../menu.js'

// El menú: va fijo al lado en todas las pantallas; en la Caja se abre con las tres rayitas.
export function Menu({ usuario, actual, nombreCaja, irA, onSalir }) {
  const [abiertos, setAbiertos] = useState({})
  const opciones = MENU.map((m) => (m.hijos ? { ...m, hijos: m.hijos.filter((h) => puede(usuario, h.id)) } : m)).filter((m) =>
    m.hijos ? m.hijos.length > 0 : puede(usuario, m.id),
  )

  return (
    <>
      <div className="drawer-lista">
        {opciones.map((m) => {
          if (!m.hijos)
            return (
              <button key={m.id} className={actual === m.id ? 'activo' : ''} onClick={() => irA(m.id)}>
                <Icono nombre={m.icono} />
                {m.id === 'caja' ? nombreCaja : m.texto}
              </button>
            )
          const abierto = abiertos[m.id] ?? m.hijos.some((h) => h.id === actual)
          return (
            <div key={m.id} className="menu-grupo">
              <button aria-expanded={abierto} onClick={() => setAbiertos({ ...abiertos, [m.id]: !abierto })}>
                <Icono nombre={m.icono} />
                {m.texto}
                <i className={abierto ? 'girado' : ''}>
                  <Icono nombre="flecha" tam={16} />
                </i>
              </button>
              {abierto &&
                m.hijos.map((h) => (
                  <button key={h.id} className={'hijo' + (actual === h.id ? ' activo' : '')} onClick={() => irA(h.id)}>
                    {h.texto}
                  </button>
                ))}
            </div>
          )
        })}
      </div>

      <div className="drawer-sep" />
      <div className="drawer-lista">
        <button onClick={() => abrirVisor('ayuda')}>
          <Icono nombre="alerta" /> Guía de uso
        </button>
        <button onClick={() => abrirVisor('legal', 'privacidad')}>
          <Icono nombre="flecha" /> Legal y privacidad
        </button>
      </div>

      <div className="drawer-pie">
        <span className="avatar">{usuario.nombre.slice(0, 2).toUpperCase()}</span>
        <div>
          {usuario.nombre}
          <small>{nombreRol(usuario.rol)}</small>
        </div>
        <button aria-label="Cerrar sesión" title="Cerrar sesión" onClick={onSalir}>
          <Icono nombre="salir" tam={18} />
        </button>
      </div>
    </>
  )
}

export default function MenuModulos({ onCerrar, irA, onSalir, ...resto }) {
  useEffect(() => {
    const alTeclear = (e) => e.key === 'Escape' && onCerrar()
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  }, [onCerrar])

  return (
    <div className="drawer-fondo" onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}>
      <nav className="drawer" aria-label="Menú">
        <div className="drawer-cab">
          <img src="./logo.png" alt="" />
          <button className="boton-icono" onClick={onCerrar} aria-label="Cerrar menú">
            ✕
          </button>
        </div>
        <Menu
          {...resto}
          irA={(id) => {
            irA(id)
            onCerrar()
          }}
          onSalir={() => {
            onCerrar()
            onSalir()
          }}
        />
      </nav>
    </div>
  )
}
