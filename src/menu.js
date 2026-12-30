// El menú lateral. Un grupo tiene "hijos"; lo demás abre una pantalla.
export const MENU = [
  { id: 'inicio', texto: 'Inicio', icono: 'inicio' },
  { id: 'caja', texto: 'Caja', icono: 'caja' },
  { id: 'inventario', texto: 'Productos', icono: 'inventario' },
  { id: 'clientes', texto: 'Clientes', icono: 'clientes' },
  { id: 'cotizaciones', texto: 'Cotizaciones', icono: 'resumen' },
  { id: 'separados', texto: 'Plan separe', icono: 'deudas' },
  { id: 'garantias', texto: 'Garantías', icono: 'factura' },
  { id: 'proveedores', texto: 'Proveedores', icono: 'compras' },
  { id: 'trabajadores', texto: 'Empleados', icono: 'clientes' },
  {
    id: 'g-mercancia',
    texto: 'Movimientos de mercancía',
    icono: 'cambiar',
    hijos: [
      { id: 'compras', texto: 'Entrada de mercancía' },
      { id: 'mercancia', texto: 'Entradas y salidas' },
    ],
  },
  {
    id: 'g-informes',
    texto: 'Informes de ventas',
    icono: 'ganancias',
    hijos: [
      { id: 'resumen', texto: 'Resumen' },
      { id: 'ventas', texto: 'Ventas' },
      { id: 'ganancias', texto: 'Ganancias' },
      { id: 'facturas', texto: 'Facturas' },
    ],
  },
  { id: 'empresa', texto: 'Empresa', icono: 'factura' },
  {
    id: 'g-tesoreria',
    texto: 'Tesorería',
    icono: 'deudas',
    hijos: [
      { id: 'tesoreria', texto: 'Caja y saldos' },
      { id: 'deudas', texto: 'Deudas' },
    ],
  },
  { id: 'mantenimiento', texto: 'Mantenimiento', icono: 'ajustes' },
  { id: 'basicos', texto: 'Básicos', icono: 'resumen' },
  { id: 'movimientos', texto: 'Consultar movimientos', icono: 'movimientos' },
]

export const TITULOS = Object.fromEntries(MENU.flatMap((m) => m.hijos || [m]).map((m) => [m.id, m.texto]))
