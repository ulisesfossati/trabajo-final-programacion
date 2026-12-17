import { Kind, parse, type OperationDefinitionNode } from 'graphql';
import { describe, expect, it } from 'vitest';

import { analizarCosto } from '../../src/graphql/seguridad';
import { COLA_DE_LA_BARRA, esquemaParaValidar, MENU_DEL_SITIO } from '../seguridad-graphql/consultas-del-sitio';

const esquema = esquemaParaValidar();

function analizar(consulta: string, variables: Record<string, unknown> = {}) {
  const documento = parse(consulta);
  const operacion = documento.definitions.find(
    (definicion): definicion is OperationDefinitionNode => definicion.kind === Kind.OPERATION_DEFINITION
  );
  if (!operacion) throw new Error('La consulta no tiene operación.');
  return analizarCosto(esquema, documento, operacion, variables);
}

const costo = (consulta: string, variables: Record<string, unknown> = {}) => analizar(consulta, variables).costo;

describe('analizarCosto', () => {
  it('CA-1: cada campo suma y cada lista multiplica por su limit', () => {
    expect(costo('{ pedidos(limit: 2) { id items { cantidad } } }')).toBe(45);
  });

  it('CA-1: una lista sin limit usa el valor por defecto del esquema', () => {
    expect(costo('{ pedidos { id } }')).toBe(1 + 20 * 1);
  });

  it('CA-1: un campo que no es lista no multiplica', () => {
    expect(costo('{ pedido(id: "1") { id mesa { numero } } }')).toBe(1 + 1 + (1 + 1));
  });

  it('CA-4: un limit de las variables se tiene en cuenta', () => {
    const consulta = 'query Cola($n: Int) { pedidos(limit: $n) { id } }';
    expect(costo(consulta, { n: 3 })).toBe(1 + 3);
    expect(costo(consulta)).toBe(1 + 20);
    expect(costo('query Cola($n: Int = 5) { pedidos(limit: $n) { id } }')).toBe(1 + 5);
  });

  it('CA-4: cuenta los limit fuera de 1 a 50, en la consulta o en las variables', () => {
    expect(analizar('{ pedidos(limit: 500) { id } }').limitesFueraDeRango).toBe(1);
    expect(analizar('query Cola($n: Int) { pedidos(limit: $n) { id } }', { n: 500 }).limitesFueraDeRango).toBe(1);
    expect(analizar('{ pedidos(limit: 0) { id } resenas(limit: -1) { id } }').limitesFueraDeRango).toBe(2);
    expect(analizar('{ pedidos(limit: 50) { id } }').limitesFueraDeRango).toBe(0);
  });

  it('CA-6: cada alias suma su parte', () => {
    const uno = costo('{ pedidos(limit: 2) { id } }');
    const cinco = costo(`{
      a: pedidos(limit: 2) { id } b: pedidos(limit: 2) { id } c: pedidos(limit: 2) { id }
      d: pedidos(limit: 2) { id } e: pedidos(limit: 2) { id }
    }`);
    expect(cinco).toBe(5 * uno);
  });

  it('CA-7: los fragmentos cuestan lo mismo que escritos de corrido', () => {
    const deCorrido = costo('{ pedidos(limit: 3) { id mesa { pedidos(limit: 4) { id } } } }');
    const conFragmentos = costo(`
      { pedidos(limit: 3) { ...ConMesa } }
      fragment ConMesa on Pedido { id mesa { ... on Mesa { pedidos(limit: 4) { id } } } }
    `);
    expect(conFragmentos).toBe(deCorrido);
  });

  it('los campos de introspeccion no suman', () => {
    expect(costo('{ __typename pedidos(limit: 1) { __typename id } }')).toBe(2);
  });

  it('CA-8: la barra y el menu quedan por debajo del tope', () => {
    expect(costo(COLA_DE_LA_BARRA)).toBeLessThan(5000);
    expect(costo(MENU_DEL_SITIO)).toBeLessThan(5000);
  });
});
