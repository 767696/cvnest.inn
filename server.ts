import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured. Please add your API key in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getUpstreamErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : 'Unexpected server error';
  const lowered = raw.toLowerCase();
  if (lowered.includes('api_key_invalid') || lowered.includes('permission_denied') || lowered.includes('not configured')) {
    return {
      status: 400,
      message: 'Please check your Gemini API key in Settings > Secrets and try again.',
    };
  }
  if (lowered.includes('resource_exhausted') || lowered.includes('429') || lowered.includes('quota')) {
    return {
      status: 429,
      message: 'AI usage limit reached right now. Please wait a moment and try again.',
    };
  }
  return { status: 500, message: raw };
}

function cleanString(value: unknown, maxLen = 2000): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function safeJsonParse<T>(text: string | undefined, fallback: T): T {
  if (!text) return fallback;
  const trimmed = text.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    return fallback;
  }
}

// --- Server-side Login Tracker & Owner-Only Admin Auth ---

interface TrackedUserRecord {
  contactKey: string;
  name: string;
  contact: string;
  loginCount: number;
  firstLoginAt: string;
  lastLoginAt: string;
}

interface TrackedPaymentRecord {
  id: string;
  contactKey: string;
  name: string;
  contact: string;
  cvTitle: string;
  utr: string;
  amount: number;
  paidAt: string;
}

interface AdminCredentialStore {
  salt: string;
  hash: string;
  claimedAt: string;
}

interface TrackerDatabase {
  users: TrackedUserRecord[];
  payments: TrackedPaymentRecord[];
  admin: AdminCredentialStore | null;
}

const DATA_DIR = path.resolve(__dirname, 'data');
const TRACKER_FILE = path.resolve(DATA_DIR, 'login_tracker.json');

function assertInsideDataDir(targetPath: string): void {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path.');
  }
}

function loadTrackerDb(): TrackerDatabase {
  try {
    assertInsideDataDir(TRACKER_FILE);
    if (!fs.existsSync(TRACKER_FILE)) {
      return { users: [], payments: [], admin: null };
    }
    const raw = fs.readFileSync(TRACKER_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<TrackerDatabase>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      payments: Array.isArray(parsed.payments) ? parsed.payments : [],
      admin:
        parsed.admin &&
        typeof parsed.admin.salt === 'string' &&
        typeof parsed.admin.hash === 'string'
          ? parsed.admin
          : null,
    };
  } catch {
    return { users: [], payments: [], admin: null };
  }
}

function saveTrackerDb(db: TrackerDatabase): void {
  assertInsideDataDir(TRACKER_FILE);
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = path.resolve(DATA_DIR, `.login_tracker.${crypto.randomBytes(6).toString('hex')}.tmp`);
  assertInsideDataDir(tmpFile);
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, TRACKER_FILE);
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function verifyPasswordHash(password: string, stored: AdminCredentialStore): boolean {
  try {
    const candidate = crypto.scryptSync(password, stored.salt, 64);
    const expected = Buffer.from(stored.hash, 'hex');
    if (candidate.length !== expected.length) return false;
    return crypto.timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

function verifyEnvPasscode(password: string, envPasscode: string): boolean {
  const a = crypto.createHash('sha256').update(password).digest();
  const b = crypto.createHash('sha256').update(envPasscode).digest();
  return crypto.timingSafeEqual(a, b);
}

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE ?? '').trim();
}

function isValidContact(contact: string): boolean {
  const looksLikeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
  const digits = contact.replace(/\D/g, '');
  const looksLikePhone = digits.length >= 10 && digits.length <= 13;
  return looksLikeEmail || looksLikePhone;
}

function normalizeContactKey(contact: string): string {
  const trimmed = contact.trim().toLowerCase();
  if (trimmed.includes('@')) return trimmed;
  return trimmed.replace(/\D/g, '');
}

// In-memory opaque Bearer session tokens (12-hour lifetime)
const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const adminSessions = new Map<string, number>();

function createAdminSession(): string {
  const token = crypto.randomBytes(32).toString('base64url');
  adminSessions.set(token, Date.now() + ADMIN_SESSION_TTL_MS);
  return token;
}

function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  return token.length > 0 ? token : null;
}

function isAdminAuthenticated(req: Request): boolean {
  const token = extractBearerToken(req);
  if (!token) return false;
  const exp = adminSessions.get(token);
  if (!exp) return false;
  if (Date.now() > exp) {
    adminSessions.delete(token);
    return false;
  }
  return true;
}

// Simple per-IP in-memory rate limiting
interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();

function allowRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const existing = rateBuckets.get(key);
  if (!existing || now > existing.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= maxRequests) return false;
  existing.count += 1;
  return true;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Record a user login on the server (public write, returns no other users' data)
  app.post('/api/auth/record-login', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!allowRateLimit(`login-log:${ip}`, 30, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many requests. Please try again later.' });
      return;
    }

    const name = cleanString(req.body?.name, 120);
    const contact = cleanString(req.body?.contact, 160);
    if (name.length < 2 || !isValidContact(contact)) {
      res.status(400).json({ error: 'Valid name and email or mobile number are required.' });
      return;
    }

    try {
      const db = loadTrackerDb();
      const contactKey = normalizeContactKey(contact);
      const now = new Date().toISOString();
      const existing = db.users.find((u) => u.contactKey === contactKey);

      if (existing) {
        existing.name = name;
        existing.contact = contact;
        existing.loginCount += 1;
        existing.lastLoginAt = now;
      } else {
        db.users.unshift({
          contactKey,
          name,
          contact,
          loginCount: 1,
          firstLoginAt: now,
          lastLoginAt: now,
        });
      }

      saveTrackerDb(db);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Could not save login record right now.' });
    }
  });

  // Record a payment reference claim on the server (public write, returns no other users' data)
  app.post('/api/auth/record-payment', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!allowRateLimit(`pay-log:${ip}`, 30, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many requests. Please try again later.' });
      return;
    }

    const name = cleanString(req.body?.name, 120);
    const contact = cleanString(req.body?.contact, 160);
    const cvTitle = cleanString(req.body?.cvTitle, 160) || 'CV Download';
    const utr = cleanString(req.body?.utr, 40).replace(/\s+/g, '');

    if (!isValidContact(contact) || utr.length < 6 || !/^[a-zA-Z0-9]+$/.test(utr)) {
      res.status(400).json({ error: 'Valid contact details and UPI Reference / UTR ID are required.' });
      return;
    }

    try {
      const db = loadTrackerDb();
      const contactKey = normalizeContactKey(contact);
      db.payments.unshift({
        id: crypto.randomBytes(8).toString('hex'),
        contactKey,
        name: name || 'User',
        contact,
        cvTitle,
        utr,
        amount: 10,
        paidAt: new Date().toISOString(),
      });
      saveTrackerDb(db);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Could not save payment record right now.' });
    }
  });

  // Owner admin status (returns no user data or secrets)
  app.get('/api/admin/status', (_req: Request, res: Response) => {
    const envSet = getEnvAdminPasscode().length > 0;
    const db = loadTrackerDb();
    res.json({
      configured: envSet || Boolean(db.admin),
      source: envSet ? 'env' : db.admin ? 'claimed' : 'none',
    });
  });

  // One-time first-run owner password claim (locked once env passcode is set or password is claimed)
  app.post('/api/admin/setup', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!allowRateLimit(`admin-setup:${ip}`, 10, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many attempts. Please try again later.' });
      return;
    }

    if (getEnvAdminPasscode().length > 0) {
      res.status(403).json({ error: 'Owner password is already managed by server settings.' });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Choose an owner password with at least 6 characters.' });
      return;
    }

    try {
      const db = loadTrackerDb();
      if (db.admin) {
        res.status(403).json({ error: 'Owner password has already been claimed. Please sign in.' });
        return;
      }

      const { salt, hash } = hashPassword(password);
      db.admin = { salt, hash, claimedAt: new Date().toISOString() };
      saveTrackerDb(db);

      const token = createAdminSession();
      res.json({ token });
    } catch {
      res.status(500).json({ error: 'Could not set up owner password right now.' });
    }
  });

  // Owner sign-in
  app.post('/api/admin/login', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!allowRateLimit(`admin-login:${ip}`, 12, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many failed attempts. Please wait 15 minutes and try again.' });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (!password) {
      res.status(400).json({ error: 'Please enter your owner password.' });
      return;
    }

    const envPasscode = getEnvAdminPasscode();
    let valid = false;

    if (envPasscode.length > 0) {
      // Configured environment passcode always overrides any claimed fallback hash
      valid = verifyEnvPasscode(password, envPasscode);
    } else {
      const db = loadTrackerDb();
      if (!db.admin) {
        res.status(400).json({ error: 'Set up your owner password first.' });
        return;
      }
      valid = verifyPasswordHash(password, db.admin);
    }

    if (!valid) {
      res.status(401).json({ error: 'Incorrect owner password.' });
      return;
    }

    const token = createAdminSession();
    res.json({ token });
  });

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (token) {
      adminSessions.delete(token);
    }
    res.json({ ok: true });
  });

  // Protected owner-only endpoint: login count, user list, and payment reference records
  app.get('/api/admin/stats', (req: Request, res: Response) => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ error: 'Owner sign-in required.' });
      return;
    }

    const db = loadTrackerDb();
    const sortedUsers = [...db.users].sort((a, b) => b.lastLoginAt.localeCompare(a.lastLoginAt));
    const sortedPayments = [...db.payments].sort((a, b) => b.paidAt.localeCompare(a.paidAt));
    const totalLogins = sortedUsers.reduce((sum, u) => sum + (Number(u.loginCount) || 0), 0);

    res.json({
      totalUniqueUsers: sortedUsers.length,
      totalLogins,
      totalPaymentClaims: sortedPayments.length,
      users: sortedUsers.map(({ name, contact, loginCount, firstLoginAt, lastLoginAt }) => ({
        name,
        contact,
        loginCount,
        firstLoginAt,
        lastLoginAt,
      })),
      payments: sortedPayments.map(({ id, name, contact, cvTitle, utr, amount, paidAt }) => ({
        id,
        name,
        contact,
        cvTitle,
        utr,
        amount,
        paidAt,
      })),
    });
  });

  // 1. Generate or polish professional summary
  app.post('/api/ai/summary', async (req: Request, res: Response) => {
    try {
      const role = cleanString(req.body?.role, 160);
      const currentSummary = cleanString(req.body?.currentSummary, 2000);
      const skills = Array.isArray(req.body?.skills)
        ? req.body.skills.map((s: unknown) => cleanString(s, 80)).filter(Boolean).slice(0, 25)
        : [];
      const experience = cleanString(req.body?.experienceHighlights, 3000);
      const tone = cleanString(req.body?.tone, 40) || 'impactful';

      if (!role && !currentSummary && !experience && skills.length === 0) {
        res.status(400).json({ error: 'Add a job title, skills, or draft summary first so AI can tailor it.' });
        return;
      }

      const ai = getGeminiClient();
      const prompt = [
        `Write a concise, polished professional CV summary in a ${tone} tone (2 to 3 crisp sentences, 45 to 75 words).`,
        'Avoid clichés like "dynamic self-starter" or "results-driven synergy". Do not invent numbers, degrees, or employers not provided.',
        'Return only the summary paragraph with no quotes or markdown.',
        role ? `Target Role: ${role}` : '',
        skills.length ? `Key Skills: ${skills.join(', ')}` : '',
        experience ? `Experience Highlights: ${experience}` : '',
        currentSummary ? `Existing Draft to Improve: ${currentSummary}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: prompt,
        system_instruction: 'You are an expert executive career coach and CV editor. Write crisp, honest, ATS-friendly resume copy in plain text.',
        generation_config: { thinking_level: 'minimal' },
        store: false,
      });

      const summary = (interaction.output_text ?? '').trim();
      if (!summary) {
        res.status(502).json({ error: 'AI returned an empty response. Please try again.' });
        return;
      }
      res.json({ summary });
    } catch (err) {
      const { status, message } = getUpstreamErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // 2. Rewrite experience/project bullets into strong achievements
  app.post('/api/ai/enhance-bullet', async (req: Request, res: Response) => {
    try {
      const title = cleanString(req.body?.title, 160);
      const organization = cleanString(req.body?.organization, 160);
      const draft = cleanString(req.body?.draft, 3000);
      const targetRole = cleanString(req.body?.targetRole, 160);

      if (!draft && !title) {
        res.status(400).json({ error: 'Enter a role title or rough notes about what you did first.' });
        return;
      }

      const ai = getGeminiClient();
      const prompt = [
        'Transform the following role/project notes into 3 to 4 strong, ATS-friendly CV bullet points.',
        'Start each bullet with a strong action verb. Keep each bullet to 1 concise sentence (12 to 24 words).',
        'Preserve any real numbers provided. Do NOT fabricate metrics, percentages, or revenues that were not in the notes.',
        targetRole ? `Target Role: ${targetRole}` : '',
        title ? `Position / Project: ${title}` : '',
        organization ? `Organization: ${organization}` : '',
        draft ? `Notes / Current Bullets:\n${draft}` : 'No draft notes provided—write realistic, grounded starting bullets for this role that the candidate can customize.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: prompt,
        system_instruction: 'You are an expert CV writer. Return strictly valid JSON matching the schema.',
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              bullets: {
                type: 'array',
                items: { type: 'string' },
                description: '3 to 4 crisp CV bullet points without leading bullet symbols.',
              },
            },
            required: ['bullets'],
          },
        },
      });

      const parsed = safeJsonParse<{ bullets?: string[] }>(interaction.output_text, {});
      const bullets = Array.isArray(parsed.bullets)
        ? parsed.bullets.map((b) => b.replace(/^[•\-*]\s*/, '').trim()).filter(Boolean).slice(0, 6)
        : [];

      if (bullets.length === 0) {
        res.status(502).json({ error: 'Could not generate bullet points. Please try again.' });
        return;
      }
      res.json({ bullets });
    } catch (err) {
      const { status, message } = getUpstreamErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. Suggest skills for target role / job description
  app.post('/api/ai/suggest-skills', async (req: Request, res: Response) => {
    try {
      const role = cleanString(req.body?.role, 160);
      const jobDescription = cleanString(req.body?.jobDescription, 4000);
      const existingSkills = Array.isArray(req.body?.existingSkills)
        ? req.body.existingSkills.map((s: unknown) => cleanString(s, 80)).filter(Boolean).slice(0, 40)
        : [];

      if (!role && !jobDescription) {
        res.status(400).json({ error: 'Enter a target job title or paste a job description first.' });
        return;
      }

      const ai = getGeminiClient();
      const prompt = [
        'Suggest relevant, high-demand CV skills grouped into technical/core skills, tools/platforms, and soft skills.',
        'Avoid duplicating existing skills listed below.',
        role ? `Target Role: ${role}` : '',
        jobDescription ? `Job Description:\n${jobDescription}` : '',
        existingSkills.length ? `Already Listed: ${existingSkills.join(', ')}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: prompt,
        system_instruction: 'Return concise, practical, ATS-recognized skill names (1 to 3 words each). Strictly valid JSON.',
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              technical: { type: 'array', items: { type: 'string' }, description: '6 to 8 core domain/technical skills' },
              tools: { type: 'array', items: { type: 'string' }, description: '5 to 6 tools, frameworks, or software' },
              soft: { type: 'array', items: { type: 'string' }, description: '4 to 5 concise interpersonal/leadership skills' },
            },
            required: ['technical', 'tools', 'soft'],
          },
        },
      });

      const parsed = safeJsonParse<{ technical?: string[]; tools?: string[]; soft?: string[] }>(
        interaction.output_text,
        {},
      );
      res.json({
        technical: Array.isArray(parsed.technical) ? parsed.technical.slice(0, 10) : [],
        tools: Array.isArray(parsed.tools) ? parsed.tools.slice(0, 8) : [],
        soft: Array.isArray(parsed.soft) ? parsed.soft.slice(0, 6) : [],
      });
    } catch (err) {
      const { status, message } = getUpstreamErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // 4. Structured AI CV Review (qualitative & actionable, no fake numeric score)
  app.post('/api/ai/review-cv', async (req: Request, res: Response) => {
    try {
      const cvText = cleanString(req.body?.cvText, 12000);
      const targetRole = cleanString(req.body?.targetRole, 160);
      const jobDescription = cleanString(req.body?.jobDescription, 6000);

      if (!cvText || cvText.length < 30) {
        res.status(400).json({ error: 'Add more details to your CV before running an AI review.' });
        return;
      }

      const ai = getGeminiClient();
      const prompt = [
        'Review this CV carefully as a senior hiring manager and ATS specialist.',
        'Provide honest, specific strengths, concrete section-by-section improvements, relevant missing keywords for the target role/job description, and one sharper professional headline suggestion.',
        targetRole ? `Target Role: ${targetRole}` : '',
        jobDescription ? `Target Job Description:\n${jobDescription}` : '',
        `CV Content:\n${cvText}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: prompt,
        system_instruction: 'Be concise, direct, encouraging, and grounded in the actual CV text. Never invent achievements. Return strictly valid JSON.',
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              overview: { type: 'string', description: '2-sentence candid assessment of readiness and positioning.' },
              headlineSuggestion: { type: 'string', description: 'One concise professional title/headline tailored to the target role.' },
              strengths: {
                type: 'array',
                items: { type: 'string' },
                description: '3 to 4 concrete strengths seen in the CV.',
              },
              improvements: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    section: { type: 'string' },
                    issue: { type: 'string' },
                    suggestion: { type: 'string' },
                  },
                  required: ['section', 'issue', 'suggestion'],
                },
                description: '3 to 5 prioritized, specific edits to improve the CV.',
              },
              missingKeywords: {
                type: 'array',
                items: { type: 'string' },
                description: 'Up to 10 relevant skills or keywords missing from the CV for the target role.',
              },
            },
            required: ['overview', 'headlineSuggestion', 'strengths', 'improvements', 'missingKeywords'],
          },
        },
      });

      const parsed = safeJsonParse(interaction.output_text, null);
      if (!parsed) {
        res.status(502).json({ error: 'Could not parse AI review results. Please try again.' });
        return;
      }
      res.json(parsed);
    } catch (err) {
      const { status, message } = getUpstreamErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // 5. Draft a full starter CV from a natural-language prompt
  app.post('/api/ai/draft-cv', async (req: Request, res: Response) => {
    try {
      const description = cleanString(req.body?.description, 4000);
      if (description.length < 10) {
        res.status(400).json({ error: 'Write a short description of your background and target job.' });
        return;
      }

      const ai = getGeminiClient();
      const prompt = [
        'Create a clean, realistic, ATS-friendly starter CV based strictly on the user description below.',
        'If the user omits contact info (email/phone/location), use clean editable placeholders like "you@email.com", "+1 555 0100", or "City, Country".',
        'Do not fabricate fake companies if the user listed specific ones; if they gave none, provide clearly editable sample entries matching their career level.',
        `User Description:\n${description}`,
      ].join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: prompt,
        system_instruction: 'You are an expert resume builder. Return strictly valid JSON matching the exact schema.',
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string', description: 'Short CV file title, e.g., Frontend Developer CV' },
              personal: {
                type: 'object',
                properties: {
                  fullName: { type: 'string' },
                  headline: { type: 'string' },
                  email: { type: 'string' },
                  phone: { type: 'string' },
                  location: { type: 'string' },
                  website: { type: 'string' },
                  linkedin: { type: 'string' },
                  summary: { type: 'string' },
                },
                required: ['fullName', 'headline', 'email', 'phone', 'location', 'summary'],
              },
              experience: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    role: { type: 'string' },
                    company: { type: 'string' },
                    location: { type: 'string' },
                    startDate: { type: 'string' },
                    endDate: { type: 'string' },
                    current: { type: 'boolean' },
                    bullets: { type: 'array', items: { type: 'string' } },
                  },
                  required: ['role', 'company', 'startDate', 'endDate', 'bullets'],
                },
              },
              education: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    degree: { type: 'string' },
                    school: { type: 'string' },
                    subject: { type: 'string', description: 'Subject, stream, or major specialization.' },
                    percentage: { type: 'string', description: 'Percentage, grade, or CGPA if provided.' },
                    location: { type: 'string' },
                    startDate: { type: 'string' },
                    endDate: { type: 'string' },
                    details: { type: 'string' },
                  },
                  required: ['degree', 'school', 'startDate', 'endDate'],
                },
              },
              projects: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    role: { type: 'string' },
                    link: { type: 'string' },
                    year: { type: 'string' },
                    description: { type: 'string' },
                  },
                  required: ['name', 'description'],
                },
              },
              skills: { type: 'array', items: { type: 'string' } },
              languages: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    level: { type: 'string' },
                  },
                  required: ['name', 'level'],
                },
              },
              certifications: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    issuer: { type: 'string' },
                    year: { type: 'string' },
                  },
                  required: ['name', 'issuer'],
                },
              },
            },
            required: ['title', 'personal', 'experience', 'education', 'skills'],
          },
        },
      });

      const parsed = safeJsonParse(interaction.output_text, null);
      if (!parsed) {
        res.status(502).json({ error: 'Could not draft CV right now. Please try again.' });
        return;
      }
      res.json(parsed);
    } catch (err) {
      const { status, message } = getUpstreamErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // 6. Parse an uploaded resume (PDF, image, or plain text) into structured editable CV JSON
  app.post('/api/ai/parse-resume', async (req: Request, res: Response) => {
    try {
      const fileName = cleanString(req.body?.fileName, 200);
      const mimeType = cleanString(req.body?.mimeType, 100).toLowerCase();
      const base64Data = typeof req.body?.base64Data === 'string' ? req.body.base64Data.trim() : '';
      const rawText = cleanString(req.body?.rawText, 24000);

      const allowedPdf = mimeType === 'application/pdf';
      const allowedImage = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(mimeType);
      const normalizedImageMime = mimeType === 'image/jpg' ? 'image/jpeg' : mimeType;

      if (!rawText && (!base64Data || (!allowedPdf && !allowedImage))) {
        res.status(400).json({ error: 'Upload a PDF, JPG/PNG image, TXT, or CVNest JSON resume file.' });
        return;
      }

      const instructionText = [
        'Extract all resume / CV details from the provided file accurately into the JSON schema.',
        'Copy every real name, email, phone, location, link, summary, job role, company, date, bullet point, education entry, project, skill, certification, and language found.',
        'Do NOT invent fake companies, degrees, or metrics. Leave missing optional strings as "".',
        fileName ? `Original file name: ${fileName}` : '',
        rawText ? `\nResume Text:\n${rawText}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const input = rawText
        ? instructionText
        : allowedPdf
          ? [
              { type: 'document' as const, mime_type: 'application/pdf' as const, data: base64Data },
              { type: 'text' as const, text: instructionText },
            ]
          : [
              { type: 'image' as const, mime_type: normalizedImageMime as 'image/png' | 'image/jpeg' | 'image/webp', data: base64Data },
              { type: 'text' as const, text: instructionText },
            ];

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input,
        system_instruction: 'You are a precise resume parser. Extract exact facts from the document and return strictly valid JSON matching the schema.',
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string', description: 'Short CV title based on candidate name or target role.' },
              personal: {
                type: 'object',
                properties: {
                  fullName: { type: 'string' },
                  headline: { type: 'string' },
                  email: { type: 'string' },
                  phone: { type: 'string' },
                  location: { type: 'string' },
                  website: { type: 'string' },
                  linkedin: { type: 'string' },
                  summary: { type: 'string' },
                },
                required: ['fullName', 'headline', 'email', 'phone', 'location', 'summary'],
              },
              experience: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    role: { type: 'string' },
                    company: { type: 'string' },
                    location: { type: 'string' },
                    startDate: { type: 'string' },
                    endDate: { type: 'string' },
                    current: { type: 'boolean' },
                    bullets: { type: 'array', items: { type: 'string' } },
                  },
                  required: ['role', 'company', 'startDate', 'endDate', 'bullets'],
                },
              },
              education: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    degree: { type: 'string' },
                    school: { type: 'string' },
                    subject: { type: 'string', description: 'Subject, stream, or major specialization.' },
                    percentage: { type: 'string', description: 'Percentage, grade, or CGPA if provided.' },
                    location: { type: 'string' },
                    startDate: { type: 'string' },
                    endDate: { type: 'string' },
                    details: { type: 'string' },
                  },
                  required: ['degree', 'school', 'startDate', 'endDate'],
                },
              },
              projects: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    role: { type: 'string' },
                    link: { type: 'string' },
                    year: { type: 'string' },
                    description: { type: 'string' },
                  },
                  required: ['name', 'description'],
                },
              },
              skills: { type: 'array', items: { type: 'string' } },
              languages: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    level: { type: 'string' },
                  },
                  required: ['name', 'level'],
                },
              },
              certifications: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    issuer: { type: 'string' },
                    year: { type: 'string' },
                  },
                  required: ['name', 'issuer'],
                },
              },
            },
            required: ['title', 'personal', 'experience', 'education', 'skills'],
          },
        },
      });

      const parsed = safeJsonParse(interaction.output_text, null);
      if (!parsed) {
        res.status(502).json({ error: 'Could not read details from that resume file. Try a clearer PDF, image, or text file.' });
        return;
      }
      res.json(parsed);
    } catch (err) {
      const { status, message } = getUpstreamErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // Clean JSON error response for malformed or oversized request bodies
  app.use((err: { status?: number; type?: string }, _req: Request, res: Response, next: (e?: unknown) => void) => {
    if (err?.type === 'entity.too.large' || err?.status === 413) {
      res.status(413).json({ error: 'That file is too large. Please upload a file smaller than 6 MB.' });
      return;
    }
    if (err?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid request format. Please try again.' });
      return;
    }
    next(err);
  });

  // Dynamic robots.txt and sitemap.xml for Google & search engine crawlers
  const resolveOrigin = (req: Request): string => {
    const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
    if (envUrl && /^https?:\/\/[a-zA-Z0-9.-]+(?::\d+)?$/i.test(envUrl)) return envUrl;
    const protoHeader = req.headers['x-forwarded-proto'];
    const rawProto = typeof protoHeader === 'string' && protoHeader.trim()
      ? protoHeader.split(',')[0].trim().toLowerCase()
      : (req.protocol || 'https').toLowerCase();
    const proto = rawProto === 'http' ? 'http' : 'https';
    const hostHeader = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`;
    const rawHost = typeof hostHeader === 'string' ? hostHeader.split(',')[0].trim() : `localhost:${PORT}`;
    const host = /^[a-zA-Z0-9.-]+(?::\d+)?$/.test(rawHost) ? rawHost : `localhost:${PORT}`;
    return `${proto}://${host}`;
  };

  app.get('/robots.txt', (req: Request, res: Response) => {
    const origin = resolveOrigin(req);
    res
      .type('text/plain; charset=utf-8')
      .send([
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/admin/',
        'Disallow: /api/auth/',
        `Sitemap: ${origin}/sitemap.xml`,
        '',
      ].join('\n'));
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const origin = resolveOrigin(req)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
    const today = new Date().toISOString().split('T')[0];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${origin}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`;
    res.type('application/xml; charset=utf-8').send(xml);
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      const indexPath = path.join(distDir, 'index.html');
      app.use(express.static(distDir, { index: false }));
      app.get('*', (req: Request, res: Response) => {
        try {
          const origin = resolveOrigin(req);
          const safeOrigin = origin.replace(/"/g, '&quot;');
          const socialImg = `${safeOrigin}/src/assets/images/cvnest_social_card_1797666967490.jpg`;
          let html = fs.readFileSync(indexPath, 'utf8');
          html = html
            .replace(
              /content="\/src\/assets\/images\/cvnest_social_card_1797666967490\.jpg"/g,
              `content="${socialImg}"`,
            )
            .replace(
              '</head>',
              `  <link rel="canonical" href="${safeOrigin}/" />\n    <meta property="og:url" content="${safeOrigin}/" />\n  </head>`,
            );
          res.type('text/html; charset=utf-8').send(html);
        } catch {
          res.sendFile(indexPath);
        }
      });
    }
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CVNest server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
