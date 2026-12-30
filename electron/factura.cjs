// Guarda en PDF lo que la pantalla mandaría a imprimir (solo el ticket), en una hoja de 80 mm
const fs = require('fs')
const path = require('path')

module.exports = async function guardarFacturaPdf(pantalla, { nombre, altoMm }, carpeta) {
  const limpio = String(nombre).replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 80) || 'Factura'
  fs.mkdirSync(carpeta, { recursive: true })
  const pdf = await pantalla.printToPDF({
    pageSize: { width: 80 / 25.4, height: Math.min(2000, Math.max(80, Number(altoMm) || 200)) / 25.4 },
    margins: { top: 0, bottom: 0, left: 0, right: 0 },
    printBackground: false,
    pageRanges: '1', // el ticket va fijo en la hoja: sin esto se repite en cada página de la pantalla de atrás
  })
  const archivo = path.join(carpeta, limpio + '.pdf')
  fs.writeFileSync(archivo, pdf)
  return archivo
}
