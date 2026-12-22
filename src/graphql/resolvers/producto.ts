import { z } from 'zod';

import { NOTAS_ORIGEN, calcularPrecio } from '../../catalogo';
import * as catalogo from '../../services/catalogo.service';
import type { Variedad } from '../../tipos';
import { ENUMS } from '../enums';
import { errorDeEntrada, noEncontrado, validar } from '../errores';
import { requiereRol } from '../permisos';
import type { Resolvers } from '../tipos.generados';

const TEXTO_INVALIDO = 'El texto de búsqueda debe tener entre 1 y 60 caracteres.';
const ORIGEN_INVALIDO = 'El origen debe tener entre 1 y 40 caracteres.';
const LIMITE_INVALIDO = 'El límite debe estar entre 1 y 50.';

/** Argumentos de `productos`. Se exporta para el test unitario de la validación. */
export const esquemaDeProductos = z.object({
  filtro: z
    .object({
      tipo: z.enum(Object.values(ENUMS.TipoProducto)).nullish(),
      origen: z.string().trim().min(1, ORIGEN_INVALIDO).max(40, ORIGEN_INVALIDO).nullish(),
      texto: z.string().trim().min(1, TEXTO_INVALIDO).max(60, TEXTO_INVALIDO).nullish(),
      precioMax: z.number().int().min(0, 'El precio máximo no puede ser negativo.').nullish(),
    })
    .nullish(),
  // Un `limit: null` explícito pisa el valor por defecto del esquema: vuelve a 20.
  limit: z
    .number()
    .int()
    .min(1, LIMITE_INVALIDO)
    .max(50, LIMITE_INVALIDO)
    .nullish()
    .transform((limite) => limite ?? 20),
});

const esquemaProductoInput = z.object({
  nombre: z.string().trim().min(1, 'El nombre es obligatorio.').max(100),
  tipo: z.enum(Object.values(ENUMS.TipoProducto)),
  origen: z.string().trim().max(40).nullish(),
  tamanio: z.string().trim().max(40).nullish(),
  gramosCafe: z.number().int().min(0).nullish(),
  precioBase: z.number().int().min(0, 'El precio base no puede ser negativo.'),
  descripcion: z.string().trim().max(500).nullish(),
});

const esquemaId = z.string().regex(/^\d+$/, 'ID de producto inválido.');

function variedad(nombre: string) {
  return { nombre, descripcion: NOTAS_ORIGEN[nombre as Variedad] ?? '' };
}

/** Producto y Variedad: productos, producto, variedades y el ABM de productos del panel. */
export const resolversDeProducto: Resolvers = {
  Query: {
    productos: async (_raiz, args) => {
      const { filtro, limit } = validar(esquemaDeProductos, args);
      return catalogo.listar({
        tipo: filtro?.tipo ?? undefined,
        variedad: filtro?.origen ?? undefined,
        q: filtro?.texto ?? undefined,
        precioMax: filtro?.precioMax ?? undefined,
        limite: limit,
      });
    },
    // Para el público, un producto dado de baja dejó de existir.
    producto: async (_raiz, { id }) => {
      const producto = await catalogo.obtener(id);
      return producto?.activo ? producto : null;
    },
    variedades: async () => (await catalogo.variedades()).map(variedad),
  },
  Mutation: {
    crearProducto: async (_raiz, { input }, ctx) => {
      requiereRol(ctx, 'admin');
      const datos = validar(esquemaProductoInput, input);
      return catalogo.crear({
        nombre: datos.nombre,
        tipo: datos.tipo,
        variedad: (datos.origen as Variedad | undefined) ?? undefined,
        tamano: datos.tamanio ?? undefined,
        gramos: datos.gramosCafe ?? undefined,
        precio_base: datos.precioBase,
        descripcion: datos.descripcion ?? undefined,
      });
    },
    actualizarProducto: async (_raiz, { id, input }, ctx) => {
      requiereRol(ctx, 'admin');
      if (!esquemaId.safeParse(id).success) {
        throw errorDeEntrada('ID de producto inválido.');
      }
      const datos = validar(esquemaProductoInput, input);
      const actualizado = await catalogo.actualizar(id, {
        nombre: datos.nombre,
        tipo: datos.tipo,
        variedad: (datos.origen as Variedad | undefined) ?? undefined,
        tamano: datos.tamanio ?? undefined,
        gramos: datos.gramosCafe ?? undefined,
        precio_base: datos.precioBase,
        descripcion: datos.descripcion ?? undefined,
      });
      if (!actualizado) {
        throw noEncontrado('Producto no encontrado.');
      }
      return actualizado;
    },
    eliminarProducto: async (_raiz, { id }, ctx) => {
      requiereRol(ctx, 'admin');
      if (!esquemaId.safeParse(id).success) {
        throw errorDeEntrada('ID de producto inválido.');
      }
      const eliminado = await catalogo.eliminar(id);
      if (!eliminado) {
        throw noEncontrado('Producto no encontrado.');
      }
      return eliminado;
    },
  },
  Producto: {
    tamanio: (producto) => producto.tamano,
    gramosCafe: (producto) => producto.gramos,
    variedad: (producto) => (producto.variedad ? variedad(producto.variedad) : null),
    // Se resuelve en el campo para que valga lo mismo por cualquier camino que llegue a un Producto.
    precio: (producto) => calcularPrecio(producto),
  },
};