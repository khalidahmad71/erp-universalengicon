// Server-signed ERP session (works in Edge middleware and Node API routes).
// The browser can READ the plain `erp_role` cookie for showing menus, but every
// access decision is taken from the signed, httpOnly `erp_session` cookie below.

import { ERP_ROLE_COOKIE_NAME, parseErpRole, type ErpRole } from '@/lib/rbac';

export const SESSION_COOKIE_NAME = 'erp_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 12; // 12 hours

export const MD_EMAILS = ['md@universalengicon.com', 'khalidahmad@universalengicon.com'];

export interface ErpSession {
  uid: string;
  email: string;
  name: string;
  role: ErpRole;
  exp: number; // unix seconds
}

function getSecret(): string {
  const s = process.env.ERP_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!s) throw new Error('ERP_SESSION_SECRET (or SUPABASE_SERVICE_ROLE_KEY) is not set on the server.');
  return s;
}

const enc = new TextEncoder();

function b64url(bytes: Uint8Array): string {
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(s: string): Uint8Array {
  const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4));
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function hmac(data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(getSecret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return b64url(new Uint8Array(sig));
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function signSession(s: Omit<ErpSession, 'exp'>): Promise<string> {
  const payload: ErpSession = { ...s, exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS };
  const body = b64url(enc.encode(JSON.stringify(payload)));
  return `${body}.${await hmac(body)}`;
}

export async function verifySession(token: string | undefined | null): Promise<ErpSession | null> {
  if (!token) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  try {
    if (!safeEqual(await hmac(body), sig)) return null;
    const p = JSON.parse(new TextDecoder().decode(fromB64url(body))) as ErpSession;
    if (!p.exp || p.exp < Math.floor(Date.now() / 1000)) return null;
    const role = parseErpRole(p.role);
    if (!role || !p.uid) return null;
    return { ...p, role };
  } catch {
    return null;
  }
}

function readCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return undefined;
}

/** Read and verify the session from an API Request (Node or Edge). */
export async function getRequestSession(req: Request): Promise<ErpSession | null> {
  return verifySession(readCookie(req.headers.get('cookie'), SESSION_COOKIE_NAME));
}

/**
 * Use at the top of an API route:
 *   const auth = await requireRole(req, ['MD', 'IT_ADMIN']);
 *   if (auth instanceof Response) return auth;
 * Pass no roles to allow any signed-in user.
 */
export async function requireRole(req: Request, roles?: ErpRole[]): Promise<ErpSession | Response> {
  const s = await getRequestSession(req);
  if (!s) {
    return Response.json({ success: false, error: 'Login required. Please sign in again.' }, { status: 401 });
  }
  if (roles && roles.length && !roles.includes(s.role) && s.role !== 'MD' && s.role !== 'ADMIN') {
    return Response.json({ success: false, error: 'Aapke role ko ye kaam karne ki permission nahi hai.' }, { status: 403 });
  }
  return s;
}

export function sessionCookieHeaders(token: string, role: ErpRole): string[] {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return [
    `${SESSION_COOKIE_NAME}=${token}; Path=/; Max-Age=${SESSION_MAX_AGE_SECONDS}; HttpOnly; SameSite=Lax${secure}`,
    `${ERP_ROLE_COOKIE_NAME}=${encodeURIComponent(role)}; Path=/; Max-Age=${SESSION_MAX_AGE_SECONDS}; SameSite=Lax${secure}`,
  ];
}

export function clearCookieHeaders(): string[] {
  return [
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`,
    `${ERP_ROLE_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`,
  ];
}
