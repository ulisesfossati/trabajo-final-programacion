/** Los DataLoader de cada petición. Los agrega specs/010. */
export type Loaders = Record<string, never>;

/** Se llama una vez por petición: un DataLoader no comparte caché entre usuarios. */
export function crearLoaders(): Loaders {
  return {};
}
