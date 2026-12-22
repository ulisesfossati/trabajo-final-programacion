import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

import config from '../config';
import { requiereSesion, requiereRol } from '../middleware/auth';

const router = express.Router();

/**
 * Rutas del panel de administración.
 *
 * -----------------------------------------------------------------------------
 * FALLA — Autorización ausente / escalada de privilegios (OWASP A01:2021)
 * -----------------------------------------------------------------------------
 * Se exige estar autenticado, pero NO se comprueba el rol: `requiereRol` está
 * importado y no se usa. Cualquier usuario autenticado (incluso con rol
 * "cliente") entra al panel y puede:
 *   - crear, editar y BORRAR productos,
 *   - cambiar contraseñas,
 *   - dar de alta usuarios y cambiarles el rol (escalada de privilegios),
 *   - ejecutar comandos en el servidor.
 *
 * Corrección: `router.use(requiereRol('admin'))` sobre las rutas sensibles.
 * -----------------------------------------------------------------------------
 */
router.use(requiereSesion);
router.use(requiereRol('admin'));

/**
 * POST /api/admin/subir-archivo
 *
 * -----------------------------------------------------------------------------
 * FALLA — Carga de archivos sin restricciones (OWASP A04:2021)
 * -----------------------------------------------------------------------------
 * No se valida la extensión, el tipo MIME ni el tamaño del archivo, y se
 * guarda con el nombre que manda el cliente (además sin sanitizar "../", lo
 * que permite escribir fuera de la carpeta de subidas). Los archivos subidos
 * se sirven con express.static desde el mismo origen.
 *
 * Corrección: validar extensión contra lista blanca (.png/.jpg/.svg saneado),
 * verificar el tipo MIME real, limitar el tamaño, generar un nombre aleatorio
 * y guardar fuera del árbol web.
 * -----------------------------------------------------------------------------
 */
const EXTENSIONES_PERMITIDAS = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const TAMANO_MAX_BYTES = 2 * 1024 * 1024; // 2 MB

function esImagenValida(buffer: Buffer, ext: string): boolean {
  if (ext === '.png') {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (ext === '.jpg' || ext === '.jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === '.webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

// se cambio la ruta nueva por POST /api/admin/imagenes
router.post('/imagenes', express.json({ limit: '4mb' }), (req, res, next) => {
  try {
    const { nombre, contenidoBase64 } = req.body || {};

    if (typeof nombre !== 'string' || typeof contenidoBase64 !== 'string' || !nombre || !contenidoBase64) {
      return res.status(400).json({ error: 'Falta el archivo.' });
    }

    const extension = path.extname(path.basename(nombre)).toLowerCase();
    if (!EXTENSIONES_PERMITIDAS.has(extension)) {
      return res.status(400).json({ error: 'Extensión de archivo no permitida.' });
    }

    const buffer = Buffer.from(contenidoBase64, 'base64');
    if (buffer.length === 0 || buffer.length > TAMANO_MAX_BYTES) {
      return res.status(400).json({ error: 'El archivo supera el tamaño máximo permitido (2 MB).' });
    }

    if (!esImagenValida(buffer, extension)) {
      return res.status(400).json({ error: 'El contenido del archivo no corresponde a una imagen válida.' });
    }

    fs.mkdirSync(config.uploadsDir, { recursive: true });

    const nombreSeguro = `${crypto.randomUUID()}${extension}`;
    const destino = path.join(config.uploadsDir, nombreSeguro);
    fs.writeFileSync(destino, buffer);

    res.json({
      mensaje: 'Archivo subido.',
      url: `/uploads/${nombreSeguro}`,
      bytes: buffer.length,
    });
  } catch (err) {
    next(err);
  }
});

export default router;