# Cambios de la versión 2.0 (para pasarlos a otros POS)

Base: versión 1.6. Los archivos son de `src/`.

## Funciones nuevas

| Función | Qué hace | Archivos |
|---|---|---|
| Plan separe | Aparta el producto, recibe abonos (entran a la caja ese día) y al entregar queda la venta. Cancelar devuelve al inventario. | `pantallas/Separados.jsx`, `almacen.js`, `movimientos.js` |
| Cotizaciones | Precio guardado, envío por WhatsApp y «Cobrar en la Caja». No aparta inventario. | `pantallas/Cotizaciones.jsx`, `almacen.js`, `pantallas/Caja.jsx` |
| Garantías | Busca por IMEI, cliente o venta y anota reclamos. | `pantallas/Garantias.jsx`, `almacen.js` |
| Retoma | Equipo usado como parte de pago; entra al inventario en «Usados». | `componentes/Cobro.jsx`, `almacen.js`, `pantallas/Caja.jsx` |
| Factura en PDF por WhatsApp | El botón guarda el PDF con el diseño del recibo (Documentos/Zona Originals/Facturas), lo copia y abre el chat: Ctrl V y enviar. | `componentes/Recibo.jsx`, `electron/factura.cjs`, `electron/main.cjs`, `electron/preload.cjs` (estos en la raíz, no en `src`) |
| Conteo de caja | Billetes y monedas al cerrar; sale en el ticket. | `componentes/CierreCaja.jsx` |
| Cliente al cobrar | Buscar o crear; queda en Clientes. Pide autorización de datos. | `componentes/Cobro.jsx`, `pantallas/Caja.jsx` |
| Banco de transferencia | Se elige al cobrar y se filtra en Ventas. | `utils.js`, `componentes/Cobro.jsx`, `pantallas/Ventas.jsx`, `componentes/DetalleVenta.jsx` |
| Permisos con interruptores | Agrega: entrada de mercancía, facturas, sacar dinero y cancelar separes. | `componentes/ConfigUsuarios.jsx`, `auth.js`, `pantallas/Caja.jsx`, `pantallas/Compras.jsx`, `pantallas/Facturas.jsx`, `componentes/FormCompra.jsx`, `componentes/MarcarPagada.jsx` |
| Entradas y salidas | Mover mercancía sin venta, con motivo. | `pantallas/Mercancia.jsx` |
| Proveedores | Ficha de proveedores. | `pantallas/Proveedores.jsx` |
| Crear producto | Botones: celular, reloj, cargador original/genérico y audífonos. | `componentes/FormProducto.jsx`, `categorias.js` |

## Diseño

- Ventanas flotantes en blanco y negro: `componentes/Ventana.jsx`, `estilos.css`.
- Menú nuevo: `menu.js`, `componentes/MenuModulos.jsx`, `App.jsx`.
- Entrada «JM Software» con logo animado: `componentes/Acceso.jsx`, `componentes/LogoAnimado.jsx`.
  **El logo dibujado es de Zona Originals: en otro negocio hay que cambiarlo.**
- Pantallas rehechas: Productos, Clientes, Empleados, Entrada de mercancía, Informes, Empresa, Tesorería y Movimientos.

## Pendiente

- Factura electrónica: aparece «En proceso de desarrollo». No envía nada a la DIAN.

## Para pasarlo a otro POS

1. No copiar encima: cada negocio tiene su nombre, logo, categorías, datos y `.env` (su propia nube).
2. Las colecciones nuevas `separados` y `cotizaciones` se agregan en `almacen.js` (nube y copia de seguridad). En Supabase no hay que cambiar nada.
3. Antes de actualizar a un cliente: copia de seguridad.
4. Si tiene dos computadores, actualizar los dos el mismo día.
