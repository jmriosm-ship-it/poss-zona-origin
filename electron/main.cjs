// Ventana de escritorio de Zona Originals POS (Windows)
const { app, BrowserWindow, Menu, ipcMain, shell } = require('electron')
const path = require('path')
const fs = require('fs')
const { execFile } = require('child_process')
const guardarFacturaPdf = require('./factura.cjs')

const ES_WHATSAPP = /^https:\/\/(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)\//

// Copias de seguridad automáticas: Documentos\Zona Originals\Copias (una por día, se guardan 30)
const carpetaCopias = () => path.join(app.getPath('documents'), 'Zona Originals', 'Copias')
const NOMBRE_COPIA = /^copia-\d{4}-\d{2}-\d{2}\.json$/

ipcMain.handle('copias:guardar', (_e, texto) => {
  try {
    const dir = carpetaCopias()
    fs.mkdirSync(dir, { recursive: true })
    const dia = new Date().toLocaleDateString('en-CA')
    const archivo = path.join(dir, 'copia-' + dia + '.json')
    fs.writeFileSync(archivo + '.tmp', String(texto))
    fs.renameSync(archivo + '.tmp', archivo)
    const viejas = fs.readdirSync(dir).filter((n) => NOMBRE_COPIA.test(n)).sort().reverse().slice(30)
    for (const n of viejas) fs.unlinkSync(path.join(dir, n))
    return { ok: true, archivo, carpeta: dir }
  } catch (err) {
    return { ok: false, error: String(err.message || err) }
  }
})
ipcMain.handle('copias:listar', () => {
  try {
    const dir = carpetaCopias()
    return {
      carpeta: dir,
      copias: fs
        .readdirSync(dir)
        .filter((n) => NOMBRE_COPIA.test(n))
        .sort()
        .reverse()
        .map((n) => ({ nombre: n, fecha: fs.statSync(path.join(dir, n)).mtime.toISOString(), tamano: fs.statSync(path.join(dir, n)).size })),
    }
  } catch {
    return { carpeta: carpetaCopias(), copias: [] }
  }
})
ipcMain.handle('copias:leer', (_e, nombre) => (NOMBRE_COPIA.test(String(nombre)) ? fs.readFileSync(path.join(carpetaCopias(), nombre), 'utf8') : null))
ipcMain.handle('impresion:listar', async (e) => (await e.sender.getPrintersAsync()).map((p) => ({ nombre: p.name, predeterminada: Boolean(p.isDefault) })))
ipcMain.handle('impresion:imprimir', (e, nombre) => new Promise((ok) => e.sender.print({ silent: true, deviceName: String(nombre), printBackground: true }, (exito, razon) => ok({ ok: exito, error: razon }))))
// Factura en PDF para WhatsApp: se guarda en Documentos, queda copiada (Ctrl V) y se abre el chat
ipcMain.handle('factura:whatsapp', async (e, datos) => {
  try {
    const archivo = await guardarFacturaPdf(e.sender, datos, path.join(app.getPath('documents'), 'Zona Originals', 'Facturas'))
    // la ruta va por variable de entorno para que ningún nombre se interprete como comando
    execFile('powershell.exe', ['-NoProfile', '-Command', 'Set-Clipboard -LiteralPath $env:ZO_PDF'], { env: { ...process.env, ZO_PDF: archivo }, windowsHide: true }, () => {})
    shell.showItemInFolder(archivo)
    if (ES_WHATSAPP.test(String(datos.enlace))) await shell.openExternal(datos.enlace)
    return { ok: true, archivo }
  } catch (err) {
    return { ok: false, error: String(err.message || err) }
  }
})
ipcMain.handle('copias:abrir', () => {
  fs.mkdirSync(carpetaCopias(), { recursive: true })
  return shell.openPath(carpetaCopias())
})

function crearVentana() {
  const ventana = new BrowserWindow({
    width: 1366,
    height: 820,
    minWidth: 1100,
    minHeight: 650,
    backgroundColor: '#f3f3f4',
    title: 'Zona Originals · Punto de venta',
    icon: path.join(__dirname, '..', 'public', 'logo.png'),
    webPreferences: { contextIsolation: true, preload: path.join(__dirname, 'preload.cjs') },
  })
  Menu.setApplicationMenu(null)
  ventana.webContents.setWindowOpenHandler(({ url }) => {
    if (ES_WHATSAPP.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  ventana.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
}

// Una sola ventana abierta a la vez
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.whenReady().then(crearVentana)
  app.on('window-all-closed', () => app.quit())
}
