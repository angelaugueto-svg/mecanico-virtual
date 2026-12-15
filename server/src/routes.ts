import { randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import { and, desc, eq, gt, sql } from 'drizzle-orm';
import express, { type NextFunction, type Request, type Response } from 'express';
import { db } from './db';
import { clients, consultations, sessions, settings } from './schema';
import { caracasDateString, formatPhone, normalizePhone } from './utils';
import { askCheo, STUB_MODE } from './cheo';
import { fetchCatalog } from './catalog';
import { sendStoreMail, smtpConfigured } from './mailer';
import { cleanupConsultationsOnly, runCleanup } from './cleanup';

export const router = express.Router();

const SESSION_DAYS = Number(process.env.SESSION_DAYS ?? 30);
/** Plan gratis (15-dic-2026): máximo de preguntas nuevas por persona al día. */
const DAILY_QUESTION_LIMIT = Number(process.env.DAILY_QUESTION_LIMIT ?? 10);

/* ---------------- helpers ---------------- */

interface AuthedRequest extends Request {
  client?: typeof clients.$inferSelect;
}

async function setSetting(key: string, value: string): Promise<void> {
  await db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
}

async function createSession(clientId: string): Promise<string> {
  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.insert(sessions).values({ token, clientId, expiresAt });
  return token;
}

/** Preguntas nuevas de hoy (America/Caracas). Solo se guardan las preguntas
 *  nuevas; los botones guiados ("Ya lo revisé", etc.) no cuentan. */
async function questionsToday(clientId: string): Promise<number> {
  const startOfTodayUtc = new Date(`${caracasDateString()}T04:00:00Z`); // Caracas = UTC-4
  const rows = await db
    .select({ n: sql<number>`count(*)` })
    .from(consultations)
    .where(
      and(
        eq(consultations.clientId, clientId),
        gt(consultations.createdAt, startOfTodayUtc),
      ),
    );
  return Number(rows[0]?.n ?? 0);
}

async function freePlanInfo(clientId: string) {
  const used = await questionsToday(clientId);
  return {
    free: true,
    dailyLimit: DAILY_QUESTION_LIMIT,
    remainingToday: Math.max(DAILY_QUESTION_LIMIT - used, 0),
  };
}

async function authClient(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) {
    res.status(401).json({ error: 'unauthorized' });
    return;
  }
  const rows = await db
    .select()
    .from(sessions)
    .where(and(eq(sessions.token, token), gt(sessions.expiresAt, new Date())))
    .limit(1);
  if (rows.length === 0) {
    res.status(401).json({ error: 'unauthorized' });
    return;
  }
  const [client] = await db.select().from(clients).where(eq(clients.id, rows[0].clientId));
  if (!client) {
    res.status(401).json({ error: 'unauthorized' });
    return;
  }
  req.client = client;
  next();
}

/* ---------------- admin auth (token en memoria) ---------------- */

const adminTokens = new Map<string, number>(); // token -> expira (ms)

function issueAdminToken(): string {
  const token = randomBytes(32).toString('hex');
  adminTokens.set(token, Date.now() + 24 * 60 * 60 * 1000);
  return token;
}

async function authAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const exp = token ? adminTokens.get(token) : undefined;
  if (!exp || exp < Date.now()) {
    res.status(401).json({ error: 'unauthorized' });
    return;
  }
  next();
}

async function getPinHash(): Promise<string | null> {
  const rows = await db.select().from(settings).where(eq(settings.key, 'admin_pin_hash'));
  return rows[0]?.value ?? null;
}

/* ---------------- health ---------------- */

router.get('/health', (_req: Request, res: Response) => {
  res.json({ ok: true, stub: STUB_MODE, free: true, smtp: smtpConfigured() });
});

/* ---------------- cliente: registro / login / sesión (gratis) ---------------- */

router.post('/register', async (req: Request, res: Response) => {
  const username = String(req.body?.username ?? '').trim();
  const phone = normalizePhone(req.body?.phone);
  if (!username || username.length < 3 || username.length > 40 || !/^[A-Za-z0-9_.\-]+$/.test(username)) {
    res.status(400).json({ error: 'invalid-username' });
    return;
  }
  if (!phone) {
    res.status(400).json({ error: 'invalid-phone' });
    return;
  }
  const byUser = await db
    .select()
    .from(clients)
    .where(sql`lower(${clients.username}) = lower(${username})`)
    .limit(1);
  if (byUser.length > 0) {
    res.status(409).json({ error: 'username-taken', message: 'Ese usuario ya lo tiene otra cuenta' });
    return;
  }
  const byPhone = await db.select().from(clients).where(eq(clients.phone, phone)).limit(1);
  if (byPhone.length > 0) {
    res.status(409).json({ error: 'phone-taken', message: 'Ese número ya está registrado' });
    return;
  }
  const [client] = await db
    .insert(clients)
    .values({ username, phone })
    .returning();
  const token = await createSession(client.id);
  await sendStoreMail(
    'Nuevo registro gratis — Mecánico Virtual',
    `Se registró un nuevo cliente en el Mecánico Virtual (plan gratis).\n\nUsuario: ${username}\nTeléfono: ${formatPhone(phone)}`,
  );
  res.json({
    token,
    client: { username: client.username, phone: formatPhone(client.phone) },
    state: 'active',
    plan: await freePlanInfo(client.id),
  });
});

router.post('/login', async (req: Request, res: Response) => {
  const username = String(req.body?.username ?? '').trim();
  const phone = normalizePhone(req.body?.phone);
  if (!username || !phone) {
    res.status(400).json({ error: 'invalid-credentials' });
    return;
  }
  const found = await db
    .select()
    .from(clients)
    .where(
      and(
        sql`lower(${clients.username}) = lower(${username})`,
        eq(clients.phone, phone),
      ),
    )
    .limit(1);
  if (found.length === 0) {
    res.status(404).json({ error: 'not-found' });
    return;
  }
  const client = found[0];
  const token = await createSession(client.id);
  res.json({
    token,
    client: { username: client.username, phone: formatPhone(client.phone) },
    state: 'active',
    plan: await freePlanInfo(client.id),
  });
});

router.get('/session', authClient, async (req: AuthedRequest, res: Response) => {
  const client = req.client!;
  res.json({
    client: { username: client.username, phone: formatPhone(client.phone) },
    state: 'active',
    plan: await freePlanInfo(client.id),
  });
});

/* ---------------- Cheo: preguntar / historial ---------------- */

router.post('/ask', authClient, async (req: AuthedRequest, res: Response) => {
  const client = req.client!;
  await runCleanup().catch((e) => console.error('[ask] cleanup:', e));
  const message = String(req.body?.message ?? '').trim();
  const mode = (req.body?.mode ?? 'question') as 'question' | 'not-that' | 'solved' | 'explain-easier' | 'how-to';
  if (!message) {
    res.status(400).json({ error: 'empty-message' });
    return;
  }
  const vehicle = {
    brand: req.body?.brand ? String(req.body.brand) : undefined,
    model: req.body?.model ? String(req.body.model) : undefined,
    year: req.body?.year ? String(req.body.year) : undefined,
    cc: req.body?.cc ? String(req.body.cc) : undefined,
  };
  const causeIndex = Number.isFinite(Number(req.body?.causeIndex))
    ? Number(req.body.causeIndex)
    : undefined;

  // Cheo no responde sin los datos de la moto (los 4 datos).
  if (mode === 'question' && (!vehicle.brand || !vehicle.model || !vehicle.year || !vehicle.cc)) {
    res.json({
      greeting: false,
      answer: 'Para ayudarte bien necesito saber de tu moto: marca, modelo, año y cilindrada. Escríbelos arriba y vuelve a preguntarme.',
      causes: [],
      parts: [],
      stub: false,
      state: 'active',
      plan: await freePlanInfo(client.id),
    });
    return;
  }

  // Plan gratis: tope de preguntas nuevas por persona al día.
  // Los botones guiados no cuentan como preguntas nuevas.
  if (mode === 'question') {
    const used = await questionsToday(client.id);
    if (used >= DAILY_QUESTION_LIMIT) {
      res.json({
        greeting: false,
        answer:
          `Ya llegaste al límite de hoy: ${DAILY_QUESTION_LIMIT} preguntas gratis por persona al día. ` +
          'Mañana puedes seguir preguntando. Si es urgente, escríbenos por WhatsApp al 0422-720-1274.',
        causes: [],
        parts: [],
        stub: false,
        state: 'active',
        limited: true,
        plan: await freePlanInfo(client.id),
      });
      return;
    }
  }

  // Saludo: solo en la primera pregunta de cada día.
  let greeting = false;
  if (mode === 'question') {
    const today = caracasDateString();
    if (client.greetingDate !== today) {
      await db.update(clients).set({ greetingDate: today }).where(eq(clients.id, client.id));
      greeting = true;
    }
  }

  const result = await askCheo(message, mode, vehicle, undefined, causeIndex);

  // Solo las preguntas nuevas se guardan (historial limpio y conteo del tope).
  if (mode === 'question') {
    await db.insert(consultations).values({
      clientId: client.id,
      question: message,
      answer: result.answer,
    });
  }
  console.log(`[ask] ${client.username} mode=${mode} greeting=${greeting}`);
  res.json({
    greeting,
    answer: result.answer,
    causes: result.causes,
    parts: [],
    stub: false,
    state: 'active',
    plan: await freePlanInfo(client.id),
  });
});

router.get('/history', authClient, async (req: AuthedRequest, res: Response) => {
  await cleanupConsultationsOnly();
  const rows = await db
    .select()
    .from(consultations)
    .where(eq(consultations.clientId, req.client!.id))
    .orderBy(desc(consultations.createdAt))
    .limit(100);
  res.json({
    consultations: rows.map((r) => ({
      id: r.id,
      question: r.question,
      answer: r.answer,
      createdAt: r.createdAt.toISOString(),
    })),
  });
});

/* ---------------- admin ---------------- */

router.post('/admin/set-pin', async (req: Request, res: Response) => {
  const existing = await getPinHash();
  if (existing) {
    res.status(403).json({ error: 'pin-already-set' });
    return;
  }
  const pin = String(req.body?.pin ?? '').trim();
  if (pin.length < 4 || pin.length > 12 || !/^\d+$/.test(pin)) {
    res.status(400).json({ error: 'invalid-pin' });
    return;
  }
  const hash = await bcrypt.hash(pin, 10);
  await setSetting('admin_pin_hash', hash);
  res.json({ adminToken: issueAdminToken() });
});

router.post('/admin/login', async (req: Request, res: Response) => {
  const pin = String(req.body?.pin ?? '').trim();
  const hash = await getPinHash();
  if (!hash) {
    res.status(404).json({ error: 'pin-not-set' });
    return;
  }
  const ok = await bcrypt.compare(pin, hash);
  if (!ok) {
    res.status(401).json({ error: 'wrong-pin' });
    return;
  }
  res.json({ adminToken: issueAdminToken() });
});

router.get('/admin/status', async (req: Request, res: Response) => {
  const pinSet = (await getPinHash()) !== null;
  res.json({ pinSet, stub: STUB_MODE, free: true });
});

router.get('/admin/dashboard', authAdmin, async (_req: Request, res: Response) => {
  await runCleanup().catch((e) => console.error('[dashboard] cleanup:', e));
  const allClients = await db.select().from(clients).orderBy(desc(clients.createdAt));

  const todayCaracas = caracasDateString();
  const startOfTodayUtc = new Date(`${todayCaracas}T04:00:00Z`); // Caracas = UTC-4
  const cutoff48 = new Date(Date.now() - 48 * 60 * 60 * 1000);
  const countsToday = await db
    .select({ clientId: consultations.clientId, n: sql<number>`count(*)` })
    .from(consultations)
    .where(gt(consultations.createdAt, startOfTodayUtc))
    .groupBy(consultations.clientId);
  const counts48 = await db
    .select({ clientId: consultations.clientId, n: sql<number>`count(*)` })
    .from(consultations)
    .where(gt(consultations.createdAt, cutoff48))
    .groupBy(consultations.clientId);
  const todayMap = new Map(countsToday.map((r) => [r.clientId, Number(r.n)]));
  const map48 = new Map(counts48.map((r) => [r.clientId, Number(r.n)]));

  res.json({
    dailyLimit: DAILY_QUESTION_LIMIT,
    clients: allClients.map((c) => ({
      id: c.id,
      username: c.username,
      phone: formatPhone(c.phone),
      createdAt: c.createdAt.toISOString(),
      consultationsToday: todayMap.get(c.id) ?? 0,
      consultations48h: map48.get(c.id) ?? 0,
    })),
  });
});

router.post('/admin/register-client', authAdmin, async (req: Request, res: Response) => {
  const username = String(req.body?.username ?? '').trim();
  const phone = normalizePhone(req.body?.phone);
  if (!username || username.length < 3 || username.length > 40 || !/^[A-Za-z0-9_.\-]+$/.test(username) || !phone) {
    res.status(400).json({ error: 'invalid-client' });
    return;
  }
  const [existing] = await db
    .select()
    .from(clients)
    .where(sql`lower(${clients.username}) = lower(${username})`)
    .limit(1);
  if (existing) {
    res.json({ ok: true, alreadyRegistered: true, message: 'Ese usuario ya estaba registrado.' });
    return;
  }
  const byPhone = await db.select().from(clients).where(eq(clients.phone, phone)).limit(1);
  if (byPhone.length > 0) {
    res.status(409).json({ error: 'phone-taken', message: 'Ese número ya está registrado' });
    return;
  }
  const [client] = await db.insert(clients).values({ username, phone }).returning();
  res.json({
    ok: true,
    alreadyRegistered: false,
    client: { username: client.username, phone: formatPhone(client.phone) },
  });
});

router.get('/admin/export', authAdmin, async (_req: Request, res: Response) => {
  const allClients = await db.select().from(clients).orderBy(clients.createdAt);
  const esc = (v: string | null | undefined): string => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = ['username,phone,created_at'];
  for (const c of allClients) {
    lines.push([esc(c.username), esc(formatPhone(c.phone)), esc(c.createdAt.toISOString())].join(','));
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="mecanico-virtual-clientes.csv"',
  );
  res.send('﻿' + lines.join('\n'));
});

router.post('/admin/cleanup', authAdmin, async (_req: Request, res: Response) => {
  const result = await runCleanup();
  res.json({ ok: true, ...result });
});

/* ---------------- catálogo (para depuración) ---------------- */

router.get('/catalog', async (_req: Request, res: Response) => {
  const parts = await fetchCatalog();
  res.json({ count: parts.length, parts: parts.slice(0, 200) });
});
