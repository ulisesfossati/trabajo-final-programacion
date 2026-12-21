import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

/** El menú y el pedido del sitio (src/public/js/app.js) hablan con /graphql. */

const PUBLICO = path.join(__dirname, '../../src/public');
const appJs = fs.readFileSync(path.join(PUBLICO, 'js/app.js'), 'utf8');
const indexHtml = fs.readFileSync(path.join(PUBLICO, 'index.html'), 'utf8');

/** El texto de una operación declarada en app.js como array de líneas o como texto. */
function operacion(nombre: string): string {
  const inicio = appJs.indexOf(nombre);
  expect(inicio, `app.js no declara ${nombre}`).toBeGreaterThan(-1);
  return appJs.slice(inicio, appJs.indexOf(';', inicio));
}

describe('menú del sitio', () => {
  it('usa la operacion MenuDelSitio con el filtro en variables', () => {
    const menu = operacion('query MenuDelSitio($filtro: FiltroProductos)');
    expect(menu).toContain('productos(filtro: $filtro');
  });

  it('pide solo los campos que muestra, sin gramosCafe', () => {
    const menu = operacion('query MenuDelSitio');
    for (const campo of ['id', 'nombre', 'tipo', 'descripcion', 'tamanio', 'precio', 'variedad { nombre }']) {
      expect(menu).toContain(campo);
    }
    expect(menu).not.toContain('gramosCafe');
  });

  it('ya no llama a la ruta REST de productos', () => {
    expect(appJs).not.toMatch(/['"]\/productos/);
  });

  it('los filtros de tipo usan los valores del enum', () => {
    for (const tipo of ['EXPRESO', 'FILTRADO', 'PASTELERIA']) {
      expect(indexHtml).toContain(`data-tipo="${tipo}"`);
    }
  });
});

describe('pedido del sitio', () => {
  it('usa la operacion CrearPedido con los datos en variables', () => {
    const crear = operacion('mutation CrearPedido($input: NuevoPedidoInput!)');
    expect(crear).toContain('crearPedido(input: $input)');
    expect(appJs).not.toMatch(/['"]\/pedidos/);
  });

  it('la mesa es un numero del 1 al 12 o para retirar', () => {
    const select = indexHtml.match(/<select id="pedido-mesa"[\s\S]*?<\/select>/)?.[0] ?? '';
    expect(select).toContain('<option value="">Para retirar en la barra</option>');
    for (let mesa = 1; mesa <= 12; mesa++) {
      expect(select).toContain(`<option value="${mesa}">Mesa ${mesa}</option>`);
    }
    expect(select).not.toContain('value="13"');
  });

  it('el formulario ya no pide el nombre del cliente', () => {
    expect(indexHtml).not.toContain('pedido-cliente');
  });

  it('nada se pinta con innerHTML', () => {
    expect(appJs).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
  });
});
