import { spawn } from 'child_process';
import { z } from 'zod';
import { requiereRol } from '../permisos';
import { errorDeEntrada } from '../errores';
import type { Resolvers } from '../tipos.generados';

const HOSTS_PERMITIDOS = new Set([
    'localhost',
    '127.0.0.1',
    'db',
    'proveedor.origen.local',
]);

const esquemaHost = z.string().trim().refine((h) => HOSTS_PERMITIDOS.has(h), {
    message: 'El host indicado no está permitido.',
});

/** probarConexion. */
export const resolversDeAdministracion: Resolvers = {
    Mutation: {
        probarConexion: async (_parent, args, ctx) => {
        requiereRol(ctx, 'admin');

        const parsed = esquemaHost.safeParse(args.host);
        if (!parsed.success) {
            throw errorDeEntrada('El host indicado no está permitido.');
        }

        const hostLimpio = parsed.data;
        return new Promise<boolean>((resolve) => {
            const proceso = spawn('ping', ['-c', '3', hostLimpio], { shell: false });
            proceso.on('error', () => resolve(false));
            proceso.on('close', (code) => resolve(code === 0));
        });
        },
    },
};