import type { CodegenConfig } from '@graphql-codegen/cli';
import { ENUMS } from './src/graphql/enums';

const config: CodegenConfig = {
  // Se incluye el esquema de test para tipar los resolvers de resetear y sembrar.
  schema: ['src/graphql/schema.graphql', 'src/graphql/schema.test.graphql'],
  generates: {
    'src/graphql/tipos.generados.ts': {
      plugins: ['typescript', 'typescript-resolvers'],
      config: {
        useTypeImports: true,
        contextType: './contexto#Contexto',
        // El padre de cada resolver es la fila de la base, no el tipo del esquema.
        mapperTypeSuffix: 'Fila',
        mappers: {
          Producto: '../tipos#Producto',
          Pedido: '../tipos#Pedido',
          ItemPedido: '../tipos#PedidoItem',
          Mesa: '../tipos#Mesa',
          Resena: '../tipos#Comentario',
          Usuario: '../tipos#UsuarioSesion',
        },
        enumsAsTypes: true,
        enumValues: ENUMS,
        // Los ids de la base son números; GraphQL los serializa como texto.
        scalars: { ID: { input: 'string', output: 'string | number' } },
      },
    },
  },
};

export default config;
