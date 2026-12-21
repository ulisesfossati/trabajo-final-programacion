import request from 'supertest';
import { app, cookieCruda } from '../helpers';

export type Cuerpo = Record<string, unknown>;

export interface ClienteGet {
    get(url: string): PromiseLike<request.Response>;
}

export interface InfoCsrf {
    token: string;
    cookies: string;
}

export function cookiesDe(res: request.Response): string {
    const setCookie = (res.headers['set-cookie'] as unknown as string[] | undefined) || [];
    return setCookie.map((c) => c.split(';')[0]).join('; ');
}

export function unirCookies(a?: string, b?: string): string {
    const partes = `${a || ''}; ${b || ''}`.split(';').map((s) => s.trim()).filter(Boolean);
    const vistas = new Set<string>();
    const unicas: string[] = [];
    for (const p of partes) {
        const nombre = p.split('=')[0];
        if (vistas.has(nombre)) continue;
        vistas.add(nombre);
        unicas.push(p);
    }
    return unicas.join('; ');
}

export async function obtenerTokenCsrf(http: ClienteGet): Promise<InfoCsrf | null> {
    const rutas = ['/api/csrf-token', '/api/auth/csrf-token', '/api/auth/csrf', '/api/csrf'];
    for (const ruta of rutas) {
        try {
        const res = await http.get(ruta);
        if (res.status === 200 && res.body) {
            const token = res.body.token || res.body.csrfToken;
            if (token) return { token, cookies: cookiesDe(res) };
        }
        } catch {
        /* esa ruta no existe */
        }
    }
    for (const pagina of ['/', '/admin.html']) {
        try {
        const res = await http.get(pagina);
        const m = /name="_csrf"\s+value="([^"]+)"/.exec(res.text || '');
        if (m) return { token: m[1], cookies: '' };
        } catch {
        /* sin formularios renderizados en el server */
        }
    }
    return null;
}

export function valorSid(cookie: string): string | null {
    const m = /sid=([^;]+)/.exec(cookie || '');
    return m ? m[1] : null;
}

export async function autenticar(username: string, password: string) {
    const res = await request(app).post('/api/auth/login').send({ username, password });
    return { res, cookies: cookiesDe(res), sid: valorSid(cookieCruda(res)) };
}

export function conSesion(cookies: string) {
    const cabeceras = { Cookie: cookies || '' };
    return {
        get: (url: string) => request(app).get(url).set(cabeceras),
        post: (url: string, cuerpo?: Cuerpo) => request(app).post(url).set(cabeceras).send(cuerpo || {}),
        put: (url: string, cuerpo?: Cuerpo) => request(app).put(url).set(cabeceras).send(cuerpo || {}),
        patch: (url: string, cuerpo?: Cuerpo) => request(app).patch(url).set(cabeceras).send(cuerpo || {}),
        delete: (url: string) => request(app).delete(url).set(cabeceras),
    };
}

export function cuerpo(res: request.Response): string {
    return JSON.stringify(res.body || {});
}