// Logo de Zona Originals dibujado en SVG (se ve nítido a cualquier tamaño). Al abrir, el avión despega
// desde la izquierda y queda dando vueltas alrededor del globo; por detrás se ve más tenue.
// avión de pasajeros visto desde arriba, con sus dos motores, mirando hacia +x
const AVION =
  'M24 0C24 1.8 21 2.9 18 2.9L6 2.9-6 21-11 21-4 2.9-14 2.5-19 10-23 10-20.5 1.6-25 0-20.5-1.6-23-10-19-10-14-2.5-4-2.9-11-21-6-21 6-2.9 18-2.9C21-2.9 24-1.8 24 0Z' +
  'M-1 7.5H6Q8 9 6 10.5H-1ZM-1-10.5H6Q8-9 6-7.5H-1Z'
const ORBITA = 'M-86 0A86 30 0 1 0 86 0A86 30 0 1 0-86 0' // por delante va de izquierda a derecha
const DESPEGUE = 'M-230 20C-160-50-86-70-86 0'

export default function LogoAnimado() {
  return (
    <svg className="logo-vuelo" viewBox="0 0 240 240" role="img" aria-label="Zona Originals">
      <defs>
        {/* la parte de atrás de la órbita no se ve donde pasa por detrás del globo */}
        <mask id="lvdetras" maskUnits="userSpaceOnUse" x="-120" y="-80" width="240" height="160">
          <rect x="-120" y="-80" width="240" height="160" fill="#fff" />
          <circle cx="1.4" cy="-5.8" r="53" fill="#000" />
        </mask>
        <radialGradient id="lv-fondo" cx="35%" cy="28%" r="80%">
          <stop offset="0" stopColor="#3a3a3f" />
          <stop offset="1" stopColor="#121214" />
        </radialGradient>
        <path id="lv-arriba" d="M36 120A84 84 0 0 1 204 120" />
        <path id="lv-abajo" d="M25 120A95 95 0 0 0 215 120" />
      </defs>

      <circle cx="120" cy="120" r="116" fill="url(#lv-fondo)" stroke="#4a4a50" />

      <g fill="none" stroke="#b9b9c0" strokeWidth="1.1" opacity="0.75">
        <circle cx="120" cy="116" r="52" />
        <ellipse cx="120" cy="116" rx="18" ry="52" />
        <ellipse cx="120" cy="116" rx="37" ry="52" />
        <path d="M120 64V168M68 116H172M75 90Q120 102 165 90M75 142Q120 130 165 142" />
      </g>

      <g fill="#f4f4f5" fontFamily="'Segoe UI', sans-serif" fontWeight="700" fontSize="24" textAnchor="middle">
        <text letterSpacing="7">
          <textPath href="#lv-arriba" startOffset="50%">ZONA</textPath>
        </text>
        <text letterSpacing="3.5">
          <textPath href="#lv-abajo" startOffset="50%">ORIGINALS</textPath>
        </text>
      </g>

      <g transform="translate(120 122) rotate(-14)">
        <g fill="none" stroke="#f4f4f5" strokeWidth="2.4" strokeLinecap="round">
          <path className="lv-orbita" d="M-86 0A86 30 0 0 0 86 0" pathLength="100" />
          <g mask="url(#lvdetras)">
            <path className="lv-orbita" d="M86 0A86 30 0 0 0-86 0" pathLength="100" />
          </g>
        </g>
        <path d={AVION} transform="scale(1.2)" fill="#fff" stroke="#121214" strokeWidth="0.8">
          <animateMotion id="lvdespegue" dur="2s" path={DESPEGUE} rotate="auto" fill="freeze" calcMode="spline" keyPoints="0;1" keyTimes="0;1" keySplines="0.3 0 0.3 1" />
          <animateMotion begin="lvdespegue.end" dur="9s" path={ORBITA} rotate="auto" repeatCount="indefinite" />
          <animate attributeName="opacity" begin="lvdespegue.end" dur="9s" values="1;1;0;0;1" keyTimes="0;0.52;0.62;0.9;1" repeatCount="indefinite" />
        </path>
      </g>
    </svg>
  )
}
