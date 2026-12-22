/**
 * Límite de intentos fallidos de login (fallas 12 y 26): por cuenta y por IP,
 * contado por intento y no por petición HTTP.
 */
const VENTANA_MS = 15 * 60 * 1000;
const MAXIMO_POR_CUENTA = 5;
const MAXIMO_POR_IP = 20;

interface Contador {
  intentos: number;
  vence: number;
}

const contadores = new Map<string, Contador>();

function contador(clave: string): Contador {
  const actual = contadores.get(clave);
  if (actual && actual.vence > Date.now()) return actual;
  const nuevo = { intentos: 0, vence: Date.now() + VENTANA_MS };
  contadores.set(clave, nuevo);
  return nuevo;
}

/**
 * Anota el intento antes de comprobar la contraseña, para que los simultáneos
 * no se cuelen. Devuelve null si está bloqueado; si no, la función que hay que
 * llamar cuando la contraseña era correcta, porque esos no cuentan.
 */
export function anotarIntento(ip: string, cuenta: string): (() => void) | null {
  const porIp = contador(`ip:${ip}`);
  const porCuenta = contador(`cuenta:${cuenta.toLowerCase()}`);
  if (porIp.intentos >= MAXIMO_POR_IP || porCuenta.intentos >= MAXIMO_POR_CUENTA) return null;
  porIp.intentos++;
  porCuenta.intentos++;
  return () => {
    porIp.intentos--;
    porCuenta.intentos--;
  };
}

export function olvidarIntentos(): void {
  contadores.clear();
}
