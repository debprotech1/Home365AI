import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import Stripe from 'stripe';
import { createDefaultSavingAreas, createInitialSeedData } from './data/seed.js';
import {
  createDefaultChildAchievements,
  createDefaultChildRewards,
  createDefaultContentGuides,
  createDefaultDeals,
  createDefaultFines,
  createDefaultFriendInvites,
  createDefaultFrontendConfig,
  createDefaultGeoAreas,
  createDefaultHouseWorks,
  createDefaultMembershipPlans,
  createDefaultNeighbours,
  createDefaultPayments,
  createDefaultSecurityAlerts,
  createDefaultTravelIdeas,
  createDefaultUsers,
  createDefaultWarranties,
  hashPassword,
  verifyPassword,
} from './data/extraSeed.js';
import {
  createDefaultAgentRules,
  createDefaultAgentRuns,
  executeAgentMission,
} from './data/agentEngine.js';
import { generateAiContent } from './data/aiContentEngine.js';
import {
  createDefaultConsumerRights,
  createDefaultEmergencyNumbers,
  createDefaultGovtBenefits,
  createDefaultJobLossChecklist,
  createDefaultLatestUpdates,
} from './data/benefitsRightsSeed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'home365.json');
const STRIPE_KEYS_FILE = path.join(DATA_DIR, 'stripe-keys.json');
const DIST_DIR = path.join(__dirname, 'dist');
const SESSION_COOKIE = 'home365_session';
const SESSION_SECRET = process.env.SESSION_SECRET || 'home365ai-local-session-secret-v1';

// --- Dynamic Stripe Keys & Hot-Swappable SDK Client ---
let cachedStripeSecret = '';
let cachedStripeClient = null;

function readSavedStripeKeys() {
  try {
    if (!fs.existsSync(STRIPE_KEYS_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(STRIPE_KEYS_FILE, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveStripeKeysToDisk(keys) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(STRIPE_KEYS_FILE, JSON.stringify(keys, null, 2), { encoding: 'utf8', mode: 0o600 });
}

function getStripeKeys() {
  const saved = readSavedStripeKeys();
  const publishableKey = String(saved.publishableKey || process.env.STRIPE_PUBLISHABLE_KEY || '').trim();
  const secretKey = String(saved.secretKey || process.env.STRIPE_SECRET_KEY || '').trim();
  const webhookSecret = String(saved.webhookSecret || process.env.STRIPE_WEBHOOK_SECRET || '').trim();
  const source = saved.secretKey || saved.publishableKey || saved.webhookSecret
    ? 'admin_panel'
    : process.env.STRIPE_SECRET_KEY
    ? 'env'
    : 'sandbox';
  return {
    publishableKey,
    secretKey,
    webhookSecret,
    source,
    updatedAt: saved.updatedAt || '',
  };
}

function getStripeClient() {
  const { secretKey } = getStripeKeys();
  if (!secretKey) {
    cachedStripeSecret = '';
    cachedStripeClient = null;
    return null;
  }
  if (cachedStripeClient && cachedStripeSecret === secretKey) {
    return cachedStripeClient;
  }
  cachedStripeSecret = secretKey;
  cachedStripeClient = new Stripe(secretKey);
  return cachedStripeClient;
}

function maskStripeKey(key) {
  if (!key) return '';
  if (key.length <= 12) return '••••' + key.slice(-4);
  return `${key.slice(0, 8)}••••••${key.slice(-4)}`;
}

function getStripeGatewayStatus(baseUrl = '') {
  const keys = getStripeKeys();
  const hasSecret = Boolean(keys.secretKey);
  const keyMode = hasSecret
    ? keys.secretKey.startsWith('sk_live_')
      ? 'live'
      : 'test'
    : 'sandbox';
  const mode =
    keyMode === 'live'
      ? 'Stripe Live Mode Connected'
      : keyMode === 'test'
      ? 'Stripe Test API Connected'
      : 'Stripe Test Sandbox (Add Keys in Admin)';
  return {
    liveConfigured: hasSecret,
    publishableKeyConfigured: Boolean(keys.publishableKey),
    webhookConfigured: Boolean(keys.webhookSecret),
    publishableKey: keys.publishableKey,
    publishableKeyMasked: maskStripeKey(keys.publishableKey),
    secretKeyMasked: maskStripeKey(keys.secretKey),
    webhookSecretMasked: maskStripeKey(keys.webhookSecret),
    keyMode,
    source: keys.source,
    updatedAt: keys.updatedAt,
    webhookUrl: baseUrl ? `${baseUrl}/api/payments/webhook` : '/api/payments/webhook',
    mode,
  };
}

function normalizeUserType(raw, allowAdmin = false) {
  const v = String(raw || '').trim().toLowerCase();
  if (allowAdmin && v === 'admin') return 'admin';
  if (v === 'local_trader') return 'local_trader';
  return 'member';
}

function makeUniqueSlug(collection, baseText, fallbackPrefix) {
  const base =
    String(baseText || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 72) || `${fallbackPrefix}-${crypto.randomBytes(3).toString('hex')}`;
  let candidate = base;
  let counter = 2;
  while (Array.isArray(collection) && collection.some((item) => item.slug === candidate)) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

function buildDefaultGallery(listing) {
  if (listing.type === 'car') {
    return [
      { url: listing.image, caption: 'Exterior Driveway View' },
      { url: '/images/car-interior.jpg', caption: 'Cabin, Touchscreen & Panoramic Roof' },
      { url: listing.id === 'list-1' ? '/images/car-hatchback.jpg' : '/images/car-ev-suv.jpg', caption: 'Street Angle & Wheel Detail' },
    ];
  }
  return [
    { url: listing.image, caption: 'Front Elevation & Kerb Appeal' },
    { url: '/images/house-kitchen.jpg', caption: 'Open-Plan Kitchen Diner & Garden Doors' },
    { url: '/images/community-fair.jpg', caption: 'Leafy Local Neighbourhood & Green' },
  ];
}

function hydrateAndMigrate(rawStore) {
  const parsed = rawStore || createInitialSeedData();
  let dirty = false;

  if (!parsed.profile) {
    parsed.profile = createInitialSeedData().profile;
    dirty = true;
  }
  const normalizedProfileRole = normalizeUserType(parsed.profile.userType, true);
  if (parsed.profile.userType !== normalizedProfileRole) {
    if (parsed.profile.userType === 'tenant') parsed.profile.residencyType = 'tenant';
    parsed.profile.userType = normalizedProfileRole;
    dirty = true;
  }
  if (!parsed.profile.residencyType) {
    parsed.profile.residencyType = 'homeowner';
    dirty = true;
  }
  if (!parsed.profile.membershipTier) {
    parsed.profile.membershipTier = 'free';
    dirty = true;
  }
  if (!parsed.profile.billingCycle) {
    parsed.profile.billingCycle = 'monthly';
    dirty = true;
  }
  if (!Array.isArray(parsed.savingAreas) || parsed.savingAreas.length === 0) {
    parsed.savingAreas = createDefaultSavingAreas();
    dirty = true;
  }
  if (!Array.isArray(parsed.users) || parsed.users.length === 0) {
    parsed.users = createDefaultUsers();
    dirty = true;
  } else {
    for (const u of parsed.users) {
      const norm = normalizeUserType(u.userType, true);
      if (u.userType !== norm) {
        if (u.userType === 'tenant') u.residencyType = 'tenant';
        u.userType = norm;
        dirty = true;
      }
    }
    const defaults = createDefaultUsers();
    for (const defUser of defaults) {
      if (!parsed.users.some((u) => u.email === defUser.email)) {
        parsed.users.push(defUser);
        dirty = true;
      }
    }
  }
  if (!Array.isArray(parsed.membershipPlans) || parsed.membershipPlans.length === 0) {
    parsed.membershipPlans = createDefaultMembershipPlans();
    dirty = true;
  }
  if (!Array.isArray(parsed.contentGuides) || parsed.contentGuides.length === 0) {
    parsed.contentGuides = createDefaultContentGuides();
    dirty = true;
  }
  if (!Array.isArray(parsed.geoAreas) || parsed.geoAreas.length === 0) {
    parsed.geoAreas = createDefaultGeoAreas();
    dirty = true;
  }
  if (!Array.isArray(parsed.deals) || parsed.deals.length === 0) {
    parsed.deals = createDefaultDeals();
    dirty = true;
  }
  if (!Array.isArray(parsed.warranties) || parsed.warranties.length === 0) {
    parsed.warranties = createDefaultWarranties();
    dirty = true;
  }
  if (!Array.isArray(parsed.securityAlerts) || parsed.securityAlerts.length === 0) {
    parsed.securityAlerts = createDefaultSecurityAlerts();
    dirty = true;
  }
  if (!Array.isArray(parsed.fines) || parsed.fines.length === 0) {
    parsed.fines = createDefaultFines();
    dirty = true;
  }
  if (!Array.isArray(parsed.houseWorks) || parsed.houseWorks.length === 0) {
    parsed.houseWorks = createDefaultHouseWorks();
    dirty = true;
  }
  if (!Array.isArray(parsed.travelIdeas) || parsed.travelIdeas.length === 0) {
    parsed.travelIdeas = createDefaultTravelIdeas();
    dirty = true;
  }
  if (!Array.isArray(parsed.childRewards) || parsed.childRewards.length === 0) {
    parsed.childRewards = createDefaultChildRewards();
    dirty = true;
  }
  if (!Array.isArray(parsed.neighbours) || parsed.neighbours.length === 0) {
    parsed.neighbours = createDefaultNeighbours();
    dirty = true;
  } else {
    for (const n of parsed.neighbours) {
      const norm = normalizeUserType(n.userType, false);
      if (n.userType !== norm) {
        n.userType = norm;
        dirty = true;
      }
    }
  }
  if (!Array.isArray(parsed.friendInvites) || parsed.friendInvites.length === 0) {
    parsed.friendInvites = createDefaultFriendInvites();
    dirty = true;
  }
  if (!Array.isArray(parsed.agentRules) || parsed.agentRules.length === 0) {
    parsed.agentRules = createDefaultAgentRules();
    dirty = true;
  }
  if (!Array.isArray(parsed.agentRuns) || parsed.agentRuns.length === 0) {
    parsed.agentRuns = createDefaultAgentRuns();
    dirty = true;
  }
  if (!parsed.frontendConfig) {
    parsed.frontendConfig = createDefaultFrontendConfig();
    dirty = true;
  }
  if (!Array.isArray(parsed.payments) || parsed.payments.length === 0) {
    parsed.payments = createDefaultPayments();
    dirty = true;
  }
  if (!Array.isArray(parsed.emergencyNumbers) || parsed.emergencyNumbers.length === 0) {
    parsed.emergencyNumbers = createDefaultEmergencyNumbers();
    dirty = true;
  }
  if (!Array.isArray(parsed.govtBenefits) || parsed.govtBenefits.length === 0) {
    parsed.govtBenefits = createDefaultGovtBenefits();
    dirty = true;
  } else {
    const defBenefits = createDefaultGovtBenefits();
    for (const defBen of defBenefits) {
      if (!parsed.govtBenefits.some((b) => b.id === defBen.id)) {
        parsed.govtBenefits.push(defBen);
        dirty = true;
      }
    }
  }
  if (!Array.isArray(parsed.jobLossChecklist) || parsed.jobLossChecklist.length === 0) {
    parsed.jobLossChecklist = createDefaultJobLossChecklist();
    dirty = true;
  }
  if (!Array.isArray(parsed.adminAuditLog)) {
    parsed.adminAuditLog = [
      {
        id: 'aud-seed-1',
        actor: 'admin@home365.uk',
        action: 'SYSTEM_INIT',
        summary: 'Home365AI Admin Studio & Platform Ops initialized with automatic SEO sitemap.',
        createdAt: new Date().toISOString(),
      },
    ];
    dirty = true;
  }
  if (!Array.isArray(parsed.latestUpdates) || parsed.latestUpdates.length === 0) {
    parsed.latestUpdates = createDefaultLatestUpdates();
    dirty = true;
  }
  if (!Array.isArray(parsed.consumerRights) || parsed.consumerRights.length === 0) {
    parsed.consumerRights = createDefaultConsumerRights();
    dirty = true;
  }

  // Enrich listings with gallery photos, featured flag, & dedicated SEO slug
  if (Array.isArray(parsed.listings)) {
    for (const listing of parsed.listings) {
      if (!Array.isArray(listing.gallery) || listing.gallery.length === 0) {
        listing.gallery = buildDefaultGallery(listing);
        dirty = true;
      }
      if (listing.featured === undefined) {
        listing.featured = listing.id === 'list-3';
        dirty = true;
      }
      if (!listing.slug) {
        listing.slug = makeUniqueSlug(parsed.listings, `${listing.title}-${listing.location}`, 'listing');
        dirty = true;
      }
    }
  }

  // Enrich children with achievements + points
  if (Array.isArray(parsed.children)) {
    for (const child of parsed.children) {
      if (!Array.isArray(child.achievements)) {
        child.achievements = createDefaultChildAchievements(child.id);
        child.rewardStars = child.achievements.reduce((s, a) => s + a.points, 0);
        dirty = true;
      }
      if (!Array.isArray(child.redeemedRewards)) {
        child.redeemedRewards = [];
        dirty = true;
      }
    }
  }

  // Enrich services with warrantyPartner, acceptingJobs, featured & dedicated SEO slug
  if (Array.isArray(parsed.services)) {
    for (const srv of parsed.services) {
      if (srv.warrantyPartner === undefined) {
        srv.warrantyPartner = srv.id === 'srv-1' || srv.id === 'srv-2';
        dirty = true;
      }
      if (srv.acceptingJobs === undefined) {
        srv.acceptingJobs = true;
        dirty = true;
      }
      if (srv.featured === undefined) {
        srv.featured = srv.id === 'srv-1';
        dirty = true;
      }
      if (!srv.slug) {
        srv.slug = makeUniqueSlug(parsed.services, `${srv.businessName}-${srv.coverage}`, 'trader');
        dirty = true;
      }
    }
  }

  // Ensure dedicated SEO slugs on deals, events, travelIdeas, and discussions
  for (const deal of parsed.deals || []) {
    if (!deal.slug) {
      deal.slug = makeUniqueSlug(parsed.deals, `${deal.title}-${deal.brand}`, 'deal');
      dirty = true;
    }
  }
  for (const evt of parsed.events || []) {
    if (!evt.slug) {
      evt.slug = makeUniqueSlug(parsed.events, `${evt.title}-${evt.location}`, 'event');
      dirty = true;
    }
  }
  for (const idea of parsed.travelIdeas || []) {
    if (!idea.slug) {
      idea.slug = makeUniqueSlug(parsed.travelIdeas, `${idea.title}-${idea.destination}`, 'travel');
      dirty = true;
    }
  }
  for (const post of parsed.discussions || []) {
    if (!post.slug) {
      post.slug = makeUniqueSlug(parsed.discussions, `${post.title}-${post.postcode}`, 'thread');
      dirty = true;
    }
  }

  // Enrich bookings with depositPaid flag
  if (Array.isArray(parsed.bookings)) {
    for (const bk of parsed.bookings) {
      if (bk.depositPaid === undefined) {
        bk.depositPaid = false;
        dirty = true;
      }
    }
  }

  return { parsed, dirty };
}

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const { parsed } = hydrateAndMigrate(createInitialSeedData());
    fs.writeFileSync(DATA_FILE, JSON.stringify(parsed, null, 2), 'utf8');
    return parsed;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const { parsed, dirty } = hydrateAndMigrate(JSON.parse(raw));
    if (dirty) {
      fs.writeFileSync(DATA_FILE, JSON.stringify(parsed, null, 2), 'utf8');
    }
    return parsed;
  } catch {
    const { parsed } = hydrateAndMigrate(createInitialSeedData());
    fs.writeFileSync(DATA_FILE, JSON.stringify(parsed, null, 2), 'utf8');
    return parsed;
  }
}

let store = ensureStore();

function persistStore() {
  const tmpFile = `${DATA_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpFile, DATA_FILE);
}

function makeId(prefix) {
  return `${prefix}-${crypto.randomBytes(4).toString('hex')}`;
}

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

function normalizePhone(phone) {
  return String(phone || '').replace(/[^\d]/g, '');
}

function buildWaLink(phone, text) {
  const digits = normalizePhone(phone);
  const encoded = encodeURIComponent(String(text || '').trim());
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

function cleanString(value, maxLen = 400) {
  return String(value ?? '').trim().slice(0, maxLen);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// --- Session Cookie Helpers ---
function signSessionToken(userId) {
  const payload = Buffer.from(JSON.stringify({ uid: userId, iat: Date.now() })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return parsed?.uid || null;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const result = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      result[k] = decodeURIComponent(v);
    }
  }
  return result;
}

function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    householdName: user.householdName,
    userType: user.userType || user.residencyType || 'member',
    residencyType: user.residencyType || 'homeowner',
    postcode: user.postcode,
    town: user.town,
    whatsappNumber: user.whatsappNumber,
    membershipTier: user.membershipTier || 'free',
    billingCycle: user.billingCycle || 'monthly',
    suspended: Boolean(user.suspended),
    createdAt: user.createdAt,
  };
}

function logAdminAction(req, action, summary) {
  store.adminAuditLog = Array.isArray(store.adminAuditLog) ? store.adminAuditLog : [];
  store.adminAuditLog.unshift({
    id: makeId('aud'),
    actor: req.adminUser?.email || 'admin@home365.uk',
    action: cleanString(action, 40),
    summary: cleanString(summary, 240),
    createdAt: new Date().toISOString(),
  });
  if (store.adminAuditLog.length > 80) {
    store.adminAuditLog.length = 80;
  }
}

function getCurrentUser(req) {
  const cookies = parseCookies(req);
  const uid = verifySessionToken(cookies[SESSION_COOKIE]);
  if (!uid) return null;
  return store.users.find((u) => u.id === uid) || null;
}

function setSessionCookie(res, userId) {
  const token = signSessionToken(userId);
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 14}`
  );
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

function requireAdmin(req, res, next) {
  const user = getCurrentUser(req);
  if (!user || user.userType !== 'admin') {
    return res.status(403).json({ error: 'Admin sign-in required. Sign in with admin@home365.uk to manage frontend & payments.' });
  }
  req.adminUser = user;
  next();
}

function fulfillPaymentEntitlement(payment) {
  if (!payment || payment.fulfilled) return;
  if (payment.paymentType === 'membership') {
    const tier = ['free', 'plus', 'family_pro'].includes(payment.referenceId) ? payment.referenceId : 'plus';
    const cycle = payment.billingCycle === 'annual' ? 'annual' : 'monthly';
    store.profile.membershipTier = tier;
    store.profile.billingCycle = cycle;
    const u = store.users.find((x) => x.id === payment.userId);
    if (u) {
      u.membershipTier = tier;
      u.billingCycle = cycle;
    }
  } else if (payment.paymentType === 'listing_boost') {
    const listing = store.listings.find((l) => l.id === payment.referenceId);
    if (listing) listing.featured = true;
  } else if (payment.paymentType === 'trader_spotlight') {
    const srv = store.services.find((s) => s.id === payment.referenceId);
    if (srv) {
      srv.featured = true;
      srv.warrantyPartner = true;
    }
  } else if (payment.paymentType === 'service_deposit') {
    const bk = store.bookings.find((b) => b.id === payment.referenceId);
    if (bk) {
      bk.depositPaid = true;
      if (bk.status === 'requested') bk.status = 'confirmed';
    }
  }
  payment.fulfilled = true;
}

const app = express();

// Raw Stripe webhook handler must precede express.json()
app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  const client = getStripeClient();
  const { webhookSecret } = getStripeKeys();
  if (!client || !webhookSecret) {
    return res.status(200).json({ received: true, mode: 'sandbox' });
  }
  try {
    const sig = req.headers['stripe-signature'];
    const event = client.webhooks.constructEvent(req.body, sig, webhookSecret);
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      const payment = (store.payments || []).find((p) => p.sessionId === session.id);
      if (payment) {
        payment.status = 'succeeded';
        payment.paymentIntentId = typeof session.payment_intent === 'string' ? session.payment_intent : '';
        fulfillPaymentEntitlement(payment);
        persistStore();
      }
    }
    res.json({ received: true });
  } catch (err) {
    res.status(400).send(`Webhook Error: ${err instanceof Error ? err.message : 'Invalid signature'}`);
  }
});

app.use(express.json({ limit: '4mb' }));

// --- SEO & GEO DEDICATED URLS + AUTOMATIC DYNAMIC XML SITEMAP ---
function buildSitemapEntries(baseUrl) {
  const today = new Date().toISOString().slice(0, 10);
  const entries = [
    { loc: `${baseUrl}/`, lastmod: today, changefreq: 'daily', priority: '1.0', section: 'home' },
  ];

  for (const g of store.contentGuides || []) {
    if (!g.slug) continue;
    entries.push({
      loc: `${baseUrl}/guides/${encodeURIComponent(g.slug)}`,
      lastmod: g.updatedAt || today,
      changefreq: 'weekly',
      priority: '0.90',
      section: 'guides',
    });
  }
  for (const a of store.geoAreas || []) {
    if (!a.slug) continue;
    entries.push({
      loc: `${baseUrl}/areas/${encodeURIComponent(a.slug)}`,
      lastmod: a.updatedAt || today,
      changefreq: 'weekly',
      priority: '0.88',
      section: 'areas',
    });
  }
  for (const l of store.listings || []) {
    if (!l.slug) continue;
    entries.push({
      loc: `${baseUrl}/marketplace/${encodeURIComponent(l.slug)}`,
      lastmod: l.postedAt || today,
      changefreq: 'daily',
      priority: '0.85',
      section: 'marketplace',
    });
  }
  for (const s of store.services || []) {
    if (!s.slug) continue;
    entries.push({
      loc: `${baseUrl}/traders/${encodeURIComponent(s.slug)}`,
      lastmod: today,
      changefreq: 'weekly',
      priority: '0.85',
      section: 'traders',
    });
  }
  for (const d of store.deals || []) {
    if (!d.slug) continue;
    entries.push({
      loc: `${baseUrl}/deals/${encodeURIComponent(d.slug)}`,
      lastmod: today,
      changefreq: 'daily',
      priority: '0.80',
      section: 'deals',
    });
  }
  for (const e of store.events || []) {
    if (!e.slug) continue;
    entries.push({
      loc: `${baseUrl}/events/${encodeURIComponent(e.slug)}`,
      lastmod: e.date || today,
      changefreq: 'weekly',
      priority: '0.78',
      section: 'events',
    });
  }
  for (const t of store.travelIdeas || []) {
    if (!t.slug) continue;
    entries.push({
      loc: `${baseUrl}/travel/${encodeURIComponent(t.slug)}`,
      lastmod: today,
      changefreq: 'monthly',
      priority: '0.75',
      section: 'travel',
    });
  }
  for (const p of store.discussions || []) {
    if (!p.slug) continue;
    entries.push({
      loc: `${baseUrl}/community/${encodeURIComponent(p.slug)}`,
      lastmod: (p.createdAt || today).slice(0, 10),
      changefreq: 'daily',
      priority: '0.72',
      section: 'community',
    });
  }
  for (const b of store.govtBenefits || []) {
    if (!b.slug) continue;
    entries.push({
      loc: `${baseUrl}/benefits/${encodeURIComponent(b.slug)}`,
      lastmod: b.updatedAt || today,
      changefreq: 'weekly',
      priority: '0.88',
      section: 'benefits',
    });
  }
  for (const u of store.latestUpdates || []) {
    if (!u.slug) continue;
    entries.push({
      loc: `${baseUrl}/updates/${encodeURIComponent(u.slug)}`,
      lastmod: u.effectiveDate || today,
      changefreq: 'daily',
      priority: '0.86',
      section: 'updates',
    });
  }
  for (const r of store.consumerRights || []) {
    if (!r.slug) continue;
    entries.push({
      loc: `${baseUrl}/rights/${encodeURIComponent(r.slug)}`,
      lastmod: today,
      changefreq: 'monthly',
      priority: '0.87',
      section: 'rights',
    });
  }
  return entries;
}

function getSitemapSummary(baseUrl) {
  const entries = buildSitemapEntries(baseUrl);
  const bySection = {};
  for (const e of entries) {
    bySection[e.section] = (bySection[e.section] || 0) + 1;
  }
  return {
    totalUrls: entries.length,
    sitemapUrl: `${baseUrl}/sitemap.xml`,
    robotsUrl: `${baseUrl}/robots.txt`,
    bySection,
    recentUrls: entries.slice(0, 22).map((e) => ({
      path: e.loc.replace(baseUrl, '') || '/',
      loc: e.loc,
      section: e.section,
      priority: e.priority,
      lastmod: e.lastmod,
    })),
    autoSyncEnabled: true,
    generatedAt: new Date().toISOString(),
  };
}

function renderSeoPage(res, next, { title, description, canonical, ogType = 'website', placename = 'United Kingdom', jsonLd, noscriptHtml = '' }) {
  const indexPath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(indexPath)) return next();
  let html = fs.readFileSync(indexPath, 'utf8');
  const siteBrand = store.frontendConfig?.siteName || 'Home365AI';
  html = html.replace(/<title>.*?<\/title>/, `<title>${escapeHtml(title)} | ${escapeHtml(siteBrand)}</title>`);
  const seoHead = `
    <meta name="description" content="${escapeHtml(description)}" />
    <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />
    <link rel="canonical" href="${escapeHtml(canonical)}" />
    <meta property="og:type" content="${escapeHtml(ogType)}" />
    <meta property="og:site_name" content="${escapeHtml(siteBrand)}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${escapeHtml(canonical)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="geo.region" content="GB" />
    <meta name="geo.placename" content="${escapeHtml(placename)}" />
    <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
  `;
  html = html.replace('</head>', `${seoHead}\n  </head>`);
  if (noscriptHtml) {
    html = html.replace('<div id="root"></div>', `<div id="root"></div><noscript><main>${noscriptHtml}</main></noscript>`);
  }
  res.type('text/html').send(html);
}

app.get('/robots.txt', (req, res) => {
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  res.type('text/plain').send(
    [
      'User-agent: *',
      'Allow: /',
      'Allow: /guides/',
      'Allow: /areas/',
      'Allow: /benefits/',
      'Allow: /updates/',
      'Allow: /rights/',
      'Allow: /marketplace/',
      'Allow: /traders/',
      'Allow: /deals/',
      'Allow: /events/',
      'Allow: /travel/',
      'Allow: /community/',
      'Disallow: /api/admin/',
      `Sitemap: ${baseUrl}/sitemap.xml`,
    ].join('\n') + '\n'
  );
});

app.get('/sitemap.xml', (req, res) => {
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const urls = buildSitemapEntries(baseUrl);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map(
      (u) =>
        `  <url>\n    <loc>${escapeHtml(u.loc)}</loc>\n    <lastmod>${escapeHtml(u.lastmod)}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    )
    .join('\n')}\n</urlset>`;
  res.type('application/xml').send(xml);
});

app.get('/api/seo/sitemap-summary', (req, res) => {
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  res.json(getSitemapSummary(baseUrl));
});

// Dedicated SEO/GEO SSR routes across all 8 namespaces
app.get('/guides/:slug', (req, res, next) => {
  const guide = (store.contentGuides || []).find((g) => g.slug === req.params.slug);
  if (!guide) return next();
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const canonical = `${baseUrl}/guides/${encodeURIComponent(guide.slug)}`;
  return renderSeoPage(res, next, {
    title: guide.title,
    description: guide.metaDescription || guide.quickAnswer,
    canonical,
    ogType: 'article',
    placename: guide.region || 'United Kingdom',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Article',
          headline: guide.title,
          description: guide.metaDescription,
          author: { '@type': 'Organization', name: guide.author || 'Home365AI' },
          dateModified: guide.updatedAt,
          datePublished: guide.updatedAt,
          mainEntityOfPage: canonical,
          spatialCoverage: { '@type': 'Place', name: guide.region || 'United Kingdom' },
          articleSection: guide.category,
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home365AI', item: `${baseUrl}/` },
            { '@type': 'ListItem', position: 2, name: guide.category, item: canonical },
            { '@type': 'ListItem', position: 3, name: guide.title, item: canonical },
          ],
        },
        ...(guide.faqs?.length
          ? [
              {
                '@type': 'FAQPage',
                mainEntity: guide.faqs.map((faq) => ({
                  '@type': 'Question',
                  name: faq.question,
                  acceptedAnswer: { '@type': 'Answer', text: faq.answer },
                })),
              },
            ]
          : []),
      ],
    },
    noscriptHtml: `<h1>${escapeHtml(guide.title)}</h1><p>${escapeHtml(guide.quickAnswer)}</p>`,
  });
});

app.get('/areas/:slug', (req, res, next) => {
  const area = (store.geoAreas || []).find((a) => a.slug === req.params.slug);
  if (!area) return next();
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const canonical = `${baseUrl}/areas/${encodeURIComponent(area.slug)}`;
  return renderSeoPage(res, next, {
    title: area.headline,
    description: area.summary,
    canonical,
    ogType: 'website',
    placename: `${area.town} ${area.postcode}`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Place',
          name: `${area.town} (${area.postcode})`,
          description: area.summary,
          geo: { '@type': 'GeoCoordinates', latitude: area.lat, longitude: area.lng },
          url: canonical,
        },
        {
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: `What local household services and savings are available in ${area.town} (${area.postcode})?`,
              acceptedAnswer: { '@type': 'Answer', text: area.summary },
            },
          ],
        },
      ],
    },
    noscriptHtml: `<h1>${escapeHtml(area.headline)}</h1><p>${escapeHtml(area.summary)}</p>`,
  });
});

app.get('/marketplace/:slug', (req, res, next) => {
  const listing = (store.listings || []).find((l) => l.slug === req.params.slug);
  if (!listing) return next();
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const canonical = `${baseUrl}/marketplace/${encodeURIComponent(listing.slug)}`;
  return renderSeoPage(res, next, {
    title: `${listing.title} — £${Number(listing.price).toLocaleString('en-GB')} (${listing.location})`,
    description: listing.description,
    canonical,
    ogType: 'product',
    placename: listing.location,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': listing.type === 'car' ? 'Vehicle' : 'Residence',
      name: listing.title,
      description: listing.description,
      url: canonical,
      offers: {
        '@type': 'Offer',
        priceCurrency: 'GBP',
        price: listing.price,
        availability: 'https://schema.org/InStock',
      },
    },
    noscriptHtml: `<h1>${escapeHtml(listing.title)}</h1><p>£${escapeHtml(listing.price)} in ${escapeHtml(listing.location)} — ${escapeHtml(listing.description)}</p>`,
  });
});

app.get('/traders/:slug', (req, res, next) => {
  const srv = (store.services || []).find((s) => s.slug === req.params.slug);
  if (!srv) return next();
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const canonical = `${baseUrl}/traders/${encodeURIComponent(srv.slug)}`;
  return renderSeoPage(res, next, {
    title: `${srv.businessName} — ${srv.category} in ${srv.coverage}`,
    description: `${srv.accreditation}. ${srv.summary} (${srv.priceUnit})`,
    canonical,
    ogType: 'business.business',
    placename: srv.coverage,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'HomeAndConstructionBusiness',
      name: srv.businessName,
      description: srv.summary,
      areaServed: srv.coverage,
      url: canonical,
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: srv.rating,
        reviewCount: srv.reviewCount || 1,
      },
    },
    noscriptHtml: `<h1>${escapeHtml(srv.businessName)}</h1><p>${escapeHtml(srv.category)} covering ${escapeHtml(srv.coverage)} — ${escapeHtml(srv.summary)}</p>`,
  });
});

app.get('/deals/:slug', (req, res, next) => {
  const deal = (store.deals || []).find((d) => d.slug === req.params.slug);
  if (!deal) return next();
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const canonical = `${baseUrl}/deals/${encodeURIComponent(deal.slug)}`;
  return renderSeoPage(res, next, {
    title: `${deal.title} (${deal.discountBadge}) — ${deal.brand}`,
    description: deal.summary,
    canonical,
    placename: store.profile.town,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Offer',
      name: deal.title,
      description: deal.summary,
      priceCurrency: 'GBP',
      validThrough: deal.expiresAt,
      url: canonical,
    },
    noscriptHtml: `<h1>${escapeHtml(deal.title)}</h1><p>${escapeHtml(deal.summary)} Code: ${escapeHtml(deal.voucherCode)}</p>`,
  });
});

app.get('/events/:slug', (req, res, next) => {
  const evt = (store.events || []).find((e) => e.slug === req.params.slug);
  if (!evt) return next();
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const canonical = `${baseUrl}/events/${encodeURIComponent(evt.slug)}`;
  return renderSeoPage(res, next, {
    title: `${evt.title} — ${evt.location}`,
    description: evt.description || `${evt.scope} event on ${evt.date} at ${evt.location}`,
    canonical,
    placename: evt.location,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Event',
      name: evt.title,
      startDate: evt.date,
      location: { '@type': 'Place', name: evt.location },
      description: evt.description,
      url: canonical,
    },
    noscriptHtml: `<h1>${escapeHtml(evt.title)}</h1><p>${escapeHtml(evt.date)} ${escapeHtml(evt.time)} at ${escapeHtml(evt.location)}</p>`,
  });
});

app.get('/travel/:slug', (req, res, next) => {
  const idea = (store.travelIdeas || []).find((t) => t.slug === req.params.slug);
  if (!idea) return next();
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const canonical = `${baseUrl}/travel/${encodeURIComponent(idea.slug)}`;
  return renderSeoPage(res, next, {
    title: `${idea.title} — Family Travel (${idea.destination})`,
    description: `${idea.duration} family trip to ${idea.destination}. ${idea.moneySavingTip}`,
    canonical,
    placename: idea.destination,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'TouristTrip',
      name: idea.title,
      description: idea.moneySavingTip,
      url: canonical,
    },
    noscriptHtml: `<h1>${escapeHtml(idea.title)}</h1><p>${escapeHtml(idea.moneySavingTip)}</p>`,
  });
});

app.get('/community/:slug', (req, res, next) => {
  const post = (store.discussions || []).find((p) => p.slug === req.params.slug);
  if (!post) return next();
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const canonical = `${baseUrl}/community/${encodeURIComponent(post.slug)}`;
  return renderSeoPage(res, next, {
    title: `${post.title} (${post.postcode} Discussion)`,
    description: post.body.slice(0, 180),
    canonical,
    placename: post.postcode,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'DiscussionForumPosting',
      headline: post.title,
      text: post.body,
      author: { '@type': 'Person', name: post.author },
      datePublished: post.createdAt,
      url: canonical,
    },
    noscriptHtml: `<h1>${escapeHtml(post.title)}</h1><p>${escapeHtml(post.body)}</p>`,
  });
});

app.get('/benefits/:slug', (req, res, next) => {
  const ben = (store.govtBenefits || []).find((b) => b.slug === req.params.slug);
  if (!ben) return next();
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const canonical = `${baseUrl}/benefits/${encodeURIComponent(ben.slug)}`;
  return renderSeoPage(res, next, {
    title: `${ben.title} — UK Govt. Benefit Guide`,
    description: ben.eligibilitySummary,
    canonical,
    ogType: 'article',
    placename: 'United Kingdom',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'GovernmentService',
      name: ben.title,
      serviceOperator: { '@type': 'GovernmentOrganization', name: ben.department },
      areaServed: { '@type': 'Country', name: 'United Kingdom' },
      description: ben.eligibilitySummary,
      url: canonical,
    },
    noscriptHtml: `<h1>${escapeHtml(ben.title)}</h1><p>${escapeHtml(ben.eligibilitySummary)}</p><p>${escapeHtml(ben.howToClaim)}</p>`,
  });
});

app.get('/updates/:slug', (req, res, next) => {
  const upd = (store.latestUpdates || []).find((u) => u.slug === req.params.slug);
  if (!upd) return next();
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const canonical = `${baseUrl}/updates/${encodeURIComponent(upd.slug)}`;
  return renderSeoPage(res, next, {
    title: `${upd.title} (${upd.source})`,
    description: upd.summary,
    canonical,
    ogType: 'article',
    placename: 'United Kingdom',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'NewsArticle',
      headline: upd.title,
      datePublished: upd.effectiveDate,
      description: upd.summary,
      author: { '@type': 'Organization', name: upd.source },
      url: canonical,
    },
    noscriptHtml: `<h1>${escapeHtml(upd.title)}</h1><p>${escapeHtml(upd.summary)}</p><p>${escapeHtml(upd.whatToDo)}</p>`,
  });
});

app.get('/rights/:slug', (req, res, next) => {
  const right = (store.consumerRights || []).find((r) => r.slug === req.params.slug);
  if (!right) return next();
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const canonical = `${baseUrl}/rights/${encodeURIComponent(right.slug)}`;
  return renderSeoPage(res, next, {
    title: `${right.title} — UK Consumer Rights`,
    description: right.summary,
    canonical,
    ogType: 'article',
    placename: 'United Kingdom',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: right.title,
      description: right.summary,
      about: right.lawReference,
      url: canonical,
    },
    noscriptHtml: `<h1>${escapeHtml(right.title)}</h1><p>${escapeHtml(right.lawReference)} — ${escapeHtml(right.summary)}</p>`,
  });
});

// --- GOVT. BENEFITS, LATEST UPDATES & UK CONSUMER RIGHTS APIs ---
app.patch('/api/govt-benefits/:id', (req, res) => {
  const ben = (store.govtBenefits || []).find((b) => b.id === req.params.id);
  if (!ben) return res.status(404).json({ error: 'Benefit scheme not found.' });
  const status = req.body?.claimStatus;
  if (['eligible', 'claimed', 'not_applicable'].includes(status)) {
    ben.claimStatus = status;
    persistStore();
  }
  res.json(ben);
});

app.post('/api/latest-updates', (req, res) => {
  const { title, category, urgency, effectiveDate, source, summary, whatToDo } = req.body || {};
  const cleanTitle = cleanString(title, 140);
  if (!cleanTitle) return res.status(400).json({ error: 'Update headline is required.' });
  const slug = makeUniqueSlug(store.latestUpdates, cleanTitle, 'update');
  const item = {
    id: makeId('upd'),
    slug,
    title: cleanTitle,
    category: cleanString(category || 'Energy & Bills', 40),
    urgency: ['action_needed', 'new_rule', 'money_saver'].includes(urgency) ? urgency : 'new_rule',
    effectiveDate: cleanString(effectiveDate || new Date().toISOString().slice(0, 10), 20),
    source: cleanString(source || 'GOV.UK / Home365AI Editorial', 60),
    summary: cleanString(summary || 'Key UK household regulatory update.', 450),
    whatToDo: cleanString(whatToDo || 'Review your household bills and calendar reminders.', 320),
    read: false,
  };
  store.latestUpdates.unshift(item);
  persistStore();
  res.status(201).json({ item, dedicatedPath: `/updates/${slug}` });
});

app.patch('/api/latest-updates/:id', (req, res) => {
  const upd = (store.latestUpdates || []).find((u) => u.id === req.params.id);
  if (!upd) return res.status(404).json({ error: 'Update not found.' });
  upd.read = req.body?.read !== undefined ? Boolean(req.body.read) : !upd.read;
  persistStore();
  res.json(upd);
});

app.post('/api/consumer-rights/draft-claim', (req, res) => {
  const { rightId, companyName, amount, reference, issueDetails } = req.body || {};
  const right = (store.consumerRights || []).find((r) => r.id === rightId) || (store.consumerRights || [])[0];
  if (!right) return res.status(404).json({ error: 'Consumer right not found.' });
  const cleanCompany = cleanString(companyName || 'the Provider / Retailer', 80);
  const cleanRef = cleanString(reference || 'N/A', 40);
  const cleanAmount = Number(amount) > 0 ? `£${Number(amount).toFixed(2)}` : 'the disputed amount';
  const cleanIssue = cleanString(issueDetails || 'The product/service did not meet statutory UK standards.', 500);
  const today = new Date().toISOString().slice(0, 10);

  const letter = [
    `Date: ${today}`,
    `To: Customer Resolutions Team, ${cleanCompany}`,
    `From: ${store.profile.memberName} (${store.profile.postcode})`,
    `Order / Account Reference: ${cleanRef}`,
    ``,
    `Subject: Formal Statutory Notice under ${right.lawReference}`,
    ``,
    `Dear ${cleanCompany},`,
    ``,
    `I am writing to formally raise a dispute regarding ${cleanAmount} (Reference: ${cleanRef}).`,
    ``,
    `Issue Summary: ${cleanIssue}`,
    ``,
    `Under ${right.lawReference}, I am exercising my UK statutory rights (${right.deadlineWindow}). Specifically: ${right.keyRights[0]}`,
    ``,
    `Please confirm in writing within 14 days how you will resolve this via a full refund, repair, or statutory compensation. If we cannot resolve this amicably, I will escalate the case to ${right.escalationBody}.`,
    ``,
    `Kind regards,`,
    `${store.profile.memberName}`,
    `${store.profile.town}, ${store.profile.postcode}`,
  ].join('\n');

  const waLink = buildWaLink('', letter);
  res.json({
    rightTitle: right.title,
    lawReference: right.lawReference,
    escalationBody: right.escalationBody,
    letter,
    waLink,
  });
});

app.patch('/api/job-loss-checklist/:id', (req, res) => {
  const item = (store.jobLossChecklist || []).find((i) => i.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Checklist step not found.' });
  item.completed = req.body?.completed !== undefined ? Boolean(req.body.completed) : !item.completed;
  persistStore();
  res.json(item);
});

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'home365ai',
    whatsappCloudConfigured: Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID),
  });
});

// --- AUTHENTICATION (REGISTER / LOGIN / LOGOUT / ME) ---
app.get('/api/auth/me', (req, res) => {
  const user = getCurrentUser(req);
  res.json({ user: sanitizeUser(user) });
});

app.post('/api/auth/register', (req, res) => {
  const { name, email, password, householdName, userType, residencyType, postcode, town, whatsappNumber, membershipTier } =
    req.body || {};
  const cleanName = cleanString(name, 70);
  const cleanEmail = cleanString(email, 120).toLowerCase();
  const rawPassword = String(password || '');
  if (!cleanName || !cleanEmail.includes('@') || rawPassword.length < 6) {
    return res.status(400).json({ error: 'Name, valid email, and a password of at least 6 characters are required.' });
  }
  if (store.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    return res.status(409).json({ error: 'An account with this email already exists. Try signing in instead.' });
  }
  const tier = ['free', 'plus', 'family_pro'].includes(membershipTier) ? membershipTier : 'free';
  const validUserType = normalizeUserType(userType, false);
  const resType = userType === 'tenant' || residencyType === 'tenant' ? 'tenant' : 'homeowner';
  const user = {
    id: makeId('usr'),
    name: cleanName,
    email: cleanEmail,
    passwordHash: hashPassword(rawPassword),
    householdName: cleanString(householdName || (validUserType === 'local_trader' ? `${cleanName} Trade Services` : `${cleanName.split(' ')[0]}'s Household`), 80),
    userType: validUserType,
    residencyType: resType,
    postcode: cleanString(postcode || store.profile.postcode, 16),
    town: cleanString(town || store.profile.town, 60),
    whatsappNumber: cleanString(whatsappNumber || store.profile.whatsappNumber, 24),
    membershipTier: tier,
    billingCycle: 'monthly',
    suspended: false,
    createdAt: new Date().toISOString(),
  };
  store.users.push(user);
  store.profile = {
    ...store.profile,
    memberName: user.name,
    householdName: user.householdName,
    userType: user.userType,
    residencyType: user.residencyType,
    postcode: user.postcode,
    town: user.town,
    whatsappNumber: user.whatsappNumber,
    membershipTier: user.membershipTier,
    billingCycle: user.billingCycle,
  };
  persistStore();
  setSessionCookie(res, user.id);
  res.status(201).json({ user: sanitizeUser(user), profile: store.profile });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const cleanEmail = cleanString(email, 120).toLowerCase();
  const user = store.users.find((u) => u.email.toLowerCase() === cleanEmail);
  if (!user || !verifyPassword(password || '', user.passwordHash)) {
    return res.status(401).json({
      error: 'Invalid email or password. Try Home Member: priya@home365.uk / home365demo, Trader: callum@thamesideheating.uk / traderdemo, or Admin: admin@home365.uk / admin365demo',
    });
  }
  if (user.suspended) {
    return res.status(403).json({
      error: 'This account is currently suspended by an administrator. Contact support@home365.uk for assistance.',
    });
  }
  const normalizedRole = normalizeUserType(user.userType, true);
  user.userType = normalizedRole;
  store.profile = {
    ...store.profile,
    memberName: user.name,
    householdName: user.householdName,
    userType: normalizedRole,
    residencyType: user.residencyType || 'homeowner',
    postcode: user.postcode,
    town: user.town,
    whatsappNumber: user.whatsappNumber,
    membershipTier: user.membershipTier || 'free',
    billingCycle: user.billingCycle || 'monthly',
  };
  persistStore();
  setSessionCookie(res, user.id);
  res.json({ user: sanitizeUser(user), profile: store.profile });
});

app.post('/api/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  const defaultProfile = createInitialSeedData().profile;
  store.profile = {
    ...defaultProfile,
    userType: 'member',
    residencyType: 'homeowner',
    membershipTier: 'free',
    billingCycle: 'monthly',
  };
  persistStore();
  res.json({ ok: true });
});

// --- BOOTSTRAP ---
app.get('/api/bootstrap', (req, res) => {
  const currentUser = sanitizeUser(getCurrentUser(req));
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const { users: _hiddenUsers, ...publicStore } = store;
  const effectiveProfile = currentUser
    ? {
        ...publicStore.profile,
        memberName: currentUser.name || publicStore.profile.memberName,
        householdName: currentUser.householdName || publicStore.profile.householdName,
        userType: currentUser.userType || publicStore.profile.userType,
        residencyType: currentUser.residencyType || publicStore.profile.residencyType,
        postcode: currentUser.postcode || publicStore.profile.postcode,
        town: currentUser.town || publicStore.profile.town,
      }
    : publicStore.profile;
  res.json({
    ...publicStore,
    profile: effectiveProfile,
    currentUser,
    seoSummary: getSitemapSummary(baseUrl),
    stripeGateway: getStripeGatewayStatus(baseUrl),
    whatsappConfig: {
      cloudApiConfigured: Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID),
      mode:
        process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID
          ? 'WhatsApp Business Cloud API'
          : 'Direct Click-to-Chat (wa.me) + Local Dispatch Log',
    },
  });
});

// Update household profile
app.patch('/api/profile', (req, res) => {
  const { householdName, memberName, userType, residencyType, postcode, town, whatsappNumber } = req.body || {};
  if (householdName) store.profile.householdName = cleanString(householdName, 80);
  if (memberName) store.profile.memberName = cleanString(memberName, 60);
  const currentUser = getCurrentUser(req);
  if (userType && currentUser?.userType !== 'admin') {
    store.profile.userType = normalizeUserType(userType, false);
    if (userType === 'tenant') store.profile.residencyType = 'tenant';
    if (userType === 'homeowner') store.profile.residencyType = 'homeowner';
  }
  if (residencyType === 'homeowner' || residencyType === 'tenant') {
    store.profile.residencyType = residencyType;
  }
  if (postcode) store.profile.postcode = cleanString(postcode, 16);
  if (town) store.profile.town = cleanString(town, 60);
  if (whatsappNumber) store.profile.whatsappNumber = cleanString(whatsappNumber, 24);
  if (currentUser) {
    currentUser.householdName = store.profile.householdName;
    currentUser.name = store.profile.memberName;
    if (currentUser.userType !== 'admin') {
      currentUser.userType = store.profile.userType;
    }
    currentUser.residencyType = store.profile.residencyType;
    currentUser.postcode = store.profile.postcode;
    currentUser.town = store.profile.town;
    currentUser.whatsappNumber = store.profile.whatsappNumber;
  }
  persistStore();
  res.json(store.profile);
});

// --- MEMBERSHIP PLANS ---
app.post('/api/membership/select', (req, res) => {
  const { tier, billingCycle } = req.body || {};
  if (!['free', 'plus', 'family_pro'].includes(tier)) {
    return res.status(400).json({ error: 'Invalid membership plan.' });
  }
  const cycle = billingCycle === 'annual' ? 'annual' : 'monthly';
  store.profile.membershipTier = tier;
  store.profile.billingCycle = cycle;
  const currentUser = getCurrentUser(req);
  if (currentUser) {
    currentUser.membershipTier = tier;
    currentUser.billingCycle = cycle;
  }
  persistStore();
  res.json({ membershipTier: tier, billingCycle: cycle, profile: store.profile });
});

// --- HOME BILLS & SAVINGS ---
app.post('/api/bills', (req, res) => {
  const { provider, category, monthlyAmount, dueDate, status, contractEnds, autoPay, potentialSavingYearly, notes } =
    req.body || {};
  const name = cleanString(provider, 80);
  const amount = Number(monthlyAmount);
  if (!name || !Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ error: 'Provider name and valid monthly amount are required.' });
  }
  const bill = {
    id: makeId('bill'),
    provider: name,
    category: cleanString(category || 'Utilities', 40),
    monthlyAmount: Math.round(amount * 100) / 100,
    dueDay: Number(String(dueDate || '2027-01-15').split('-')[2]) || 15,
    dueDate: cleanString(dueDate || '2027-01-15', 20),
    status: ['paid', 'due_soon', 'overdue'].includes(status) ? status : 'due_soon',
    contractEnds: cleanString(contractEnds || '', 20),
    autoPay: Boolean(autoPay),
    potentialSavingYearly: Math.max(0, Math.round(Number(potentialSavingYearly) || 0)),
    notes: cleanString(notes || '', 240),
  };
  store.bills.unshift(bill);
  persistStore();
  res.status(201).json(bill);
});

app.patch('/api/bills/:id', (req, res) => {
  const bill = store.bills.find((b) => b.id === req.params.id);
  if (!bill) return res.status(404).json({ error: 'Bill not found' });
  const { status, monthlyAmount, autoPay, notes } = req.body || {};
  if (['paid', 'due_soon', 'overdue'].includes(status)) bill.status = status;
  if (monthlyAmount !== undefined && Number.isFinite(Number(monthlyAmount))) {
    bill.monthlyAmount = Math.round(Number(monthlyAmount) * 100) / 100;
  }
  if (autoPay !== undefined) bill.autoPay = Boolean(autoPay);
  if (notes !== undefined) bill.notes = cleanString(notes, 240);
  persistStore();
  res.json(bill);
});

app.delete('/api/bills/:id', (req, res) => {
  const idx = store.bills.findIndex((b) => b.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Bill not found' });
  store.bills.splice(idx, 1);
  persistStore();
  res.json({ ok: true });
});

app.post('/api/savings-goals', (req, res) => {
  const { title, targetAmount, currentAmount, monthlyContribution, targetDate, category } = req.body || {};
  const cleanTitle = cleanString(title, 90);
  const target = Number(targetAmount);
  if (!cleanTitle || !Number.isFinite(target) || target <= 0) {
    return res.status(400).json({ error: 'Goal title and valid target amount are required.' });
  }
  const goal = {
    id: makeId('goal'),
    title: cleanTitle,
    targetAmount: Math.round(target),
    currentAmount: Math.max(0, Math.round(Number(currentAmount) || 0)),
    monthlyContribution: Math.max(0, Math.round(Number(monthlyContribution) || 100)),
    targetDate: cleanString(targetDate || '2027-12-01', 20),
    category: cleanString(category || 'Home Upgrade', 40),
  };
  store.savingsGoals.unshift(goal);
  persistStore();
  res.status(201).json(goal);
});

app.patch('/api/savings-goals/:id', (req, res) => {
  const goal = store.savingsGoals.find((g) => g.id === req.params.id);
  if (!goal) return res.status(404).json({ error: 'Savings goal not found' });
  const { addAmount, currentAmount } = req.body || {};
  if (addAmount !== undefined && Number.isFinite(Number(addAmount))) {
    goal.currentAmount = Math.max(0, Math.round(goal.currentAmount + Number(addAmount)));
  } else if (currentAmount !== undefined && Number.isFinite(Number(currentAmount))) {
    goal.currentAmount = Math.max(0, Math.round(Number(currentAmount)));
  }
  persistStore();
  res.json(goal);
});

app.post('/api/savings-tips/:id/apply', (req, res) => {
  const tip = store.savingsTips.find((t) => t.id === req.params.id);
  if (!tip) return res.status(404).json({ error: 'Savings tip not found' });
  tip.applied = !tip.applied;
  persistStore();
  res.json(tip);
});

app.post('/api/saving-areas', (req, res) => {
  const { title, audience, category, difficulty, ukSchemeNote, summary, actionLabel, estimatedYearlySaving } =
    req.body || {};
  const cleanTitle = cleanString(title, 100);
  const saving = Math.max(10, Math.round(Number(estimatedYearlySaving) || 120));
  if (!cleanTitle) {
    return res.status(400).json({ error: 'Saving area title is required.' });
  }
  const validAudience = ['homeowner', 'tenant', 'both'].includes(audience) ? audience : 'both';
  const area = {
    id: makeId('area'),
    title: cleanTitle,
    audience: validAudience,
    category: cleanString(category || 'Household', 40),
    difficulty: cleanString(difficulty || '15 Mins', 24),
    ukSchemeNote: cleanString(ukSchemeNote || 'Custom household saving checklist', 140),
    summary: cleanString(summary || 'Track concrete steps to reduce annual household outgoings.', 300),
    checklist: [
      {
        id: makeId('chk'),
        label: cleanString(actionLabel || `Complete "${cleanTitle}" review`, 160),
        saving,
        completed: false,
      },
    ],
  };
  store.savingAreas.unshift(area);
  persistStore();
  res.status(201).json(area);
});

app.patch('/api/saving-areas/:areaId/checklist/:itemId', (req, res) => {
  const area = store.savingAreas.find((a) => a.id === req.params.areaId);
  if (!area) return res.status(404).json({ error: 'Saving area not found' });
  const item = area.checklist.find((c) => c.id === req.params.itemId);
  if (!item) return res.status(404).json({ error: 'Checklist item not found' });
  item.completed = req.body?.completed !== undefined ? Boolean(req.body.completed) : !item.completed;
  persistStore();
  res.json(area);
});

app.delete('/api/saving-areas/:areaId', (req, res) => {
  const idx = store.savingAreas.findIndex((a) => a.id === req.params.areaId);
  if (idx === -1) return res.status(404).json({ error: 'Saving area not found' });
  store.savingAreas.splice(idx, 1);
  persistStore();
  res.json({ ok: true });
});

// --- SEO / GEO CONTENT HUB ---
app.post('/api/guides', (req, res) => {
  const { title, category, audience, region, metaDescription, quickAnswer, body, faqQuestion, faqAnswer } =
    req.body || {};
  const cleanTitle = cleanString(title, 140);
  if (!cleanTitle) return res.status(400).json({ error: 'Guide title is required.' });
  const baseSlug = slugify(cleanTitle) || makeId('guide');
  const slug = store.contentGuides.some((g) => g.slug === baseSlug) ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;
  const guide = {
    id: makeId('guide'),
    slug,
    title: cleanTitle,
    category: cleanString(category || 'Home Bills & Energy', 50),
    audience: cleanString(audience || 'Homeowners & Tenants', 40),
    region: cleanString(region || 'United Kingdom', 60),
    readTime: '4 min read',
    updatedAt: new Date().toISOString().slice(0, 10),
    author: store.profile.memberName,
    metaDescription: cleanString(metaDescription || quickAnswer || cleanTitle, 220),
    quickAnswer: cleanString(quickAnswer || body || cleanTitle, 500),
    keyFacts: [cleanString(quickAnswer || cleanTitle, 200)],
    sections: [
      {
        heading: 'Key Action Steps',
        body: cleanString(body || quickAnswer || 'Practical steps for UK households.', 1600),
      },
    ],
    faqs:
      faqQuestion && faqAnswer
        ? [{ question: cleanString(faqQuestion, 180), answer: cleanString(faqAnswer, 400) }]
        : [],
  };
  store.contentGuides.unshift(guide);
  persistStore();
  res.status(201).json(guide);
});

// --- DEALS, DISCOUNTS & VOUCHERS ---
app.post('/api/deals', (req, res) => {
  const { title, brand, category, discountBadge, voucherCode, memberTier, estimatedSaving, expiresAt, summary } =
    req.body || {};
  const cleanTitle = cleanString(title, 120);
  if (!cleanTitle) return res.status(400).json({ error: 'Deal title is required.' });
  const deal = {
    id: makeId('deal'),
    slug: makeUniqueSlug(store.deals, `${cleanTitle}-${brand || 'local'}`, 'deal'),
    title: cleanTitle,
    brand: cleanString(brand || 'Local Partner', 60),
    category: cleanString(category || 'Home & Garden', 40),
    discountBadge: cleanString(discountBadge || '15% OFF', 24),
    voucherCode: cleanString(voucherCode || 'HOME365SAVE', 30).toUpperCase(),
    memberTier: memberTier === 'plus' ? 'plus' : 'free',
    estimatedSaving: Math.max(5, Math.round(Number(estimatedSaving) || 30)),
    expiresAt: cleanString(expiresAt || '2027-03-31', 20),
    claims: 1,
    summary: cleanString(summary || 'Member-submitted household deal.', 280),
    terms: 'Check provider terms when applying voucher.',
  };
  store.deals.unshift(deal);
  persistStore();
  res.status(201).json(deal);
});

app.post('/api/deals/:id/claim', (req, res) => {
  const deal = store.deals.find((d) => d.id === req.params.id);
  if (!deal) return res.status(404).json({ error: 'Deal not found' });
  deal.claims = (deal.claims || 0) + 1;
  persistStore();
  res.json(deal);
});

// --- WARRANTIES & AUTO-ASSIGN TO TRADERS ---
app.post('/api/warranties', (req, res) => {
  const {
    itemName,
    brand,
    model,
    serialNumber,
    category,
    purchaseDate,
    expiryDate,
    warrantyYears,
    autoAssignEnabled,
    autoAssignDaysBefore,
    assignedServiceId,
    scanSource,
    notes,
  } = req.body || {};
  const cleanItem = cleanString(itemName, 110);
  if (!cleanItem || !expiryDate) {
    return res.status(400).json({ error: 'Item name and warranty expiry date are required.' });
  }
  const matchedService =
    store.services.find((s) => s.id === assignedServiceId) ||
    store.services.find((s) => s.category === category) ||
    store.services[0];
  const warranty = {
    id: makeId('war'),
    itemName: cleanItem,
    brand: cleanString(brand || 'Home Appliance', 50),
    model: cleanString(model || 'Standard', 50),
    serialNumber: cleanString(serialNumber || `SN-${crypto.randomBytes(3).toString('hex').toUpperCase()}`, 40),
    category: cleanString(category || matchedService?.category || 'Plumbing & Heating', 50),
    purchaseDate: cleanString(purchaseDate || new Date().toISOString().slice(0, 10), 20),
    expiryDate: cleanString(expiryDate, 20),
    warrantyYears: Math.max(1, Math.min(15, Number(warrantyYears) || 2)),
    autoAssignEnabled: autoAssignEnabled !== false,
    autoAssignDaysBefore: Math.max(7, Math.min(90, Number(autoAssignDaysBefore) || 30)),
    assignedServiceId: matchedService?.id || 'srv-1',
    assignedBusinessName: matchedService?.businessName || 'Thameside Heating & Smart Boilers',
    autoAssignStatus: 'armed',
    scanSource: cleanString(scanSource || 'Mobile Receipt Scan', 40),
    notes: cleanString(notes || 'Scanned via Home365AI Mobile Warranty Scanner.', 260),
  };
  store.warranties.unshift(warranty);
  persistStore();
  res.status(201).json(warranty);
});

app.patch('/api/warranties/:id', (req, res) => {
  const warranty = store.warranties.find((w) => w.id === req.params.id);
  if (!warranty) return res.status(404).json({ error: 'Warranty not found' });
  if (req.body?.autoAssignEnabled !== undefined) warranty.autoAssignEnabled = Boolean(req.body.autoAssignEnabled);
  if (req.body?.autoAssignDaysBefore !== undefined) {
    warranty.autoAssignDaysBefore = Math.max(7, Math.min(90, Number(req.body.autoAssignDaysBefore) || 30));
  }
  if (req.body?.assignedServiceId) {
    const srv = store.services.find((s) => s.id === req.body.assignedServiceId);
    if (srv) {
      warranty.assignedServiceId = srv.id;
      warranty.assignedBusinessName = srv.businessName;
    }
  }
  persistStore();
  res.json(warranty);
});

app.post('/api/warranties/:id/auto-assign', (req, res) => {
  const warranty = store.warranties.find((w) => w.id === req.params.id);
  if (!warranty) return res.status(404).json({ error: 'Warranty not found' });
  const service =
    store.services.find((s) => s.id === warranty.assignedServiceId) || store.services[0];
  if (!service) return res.status(404).json({ error: 'Assigned service provider not found' });

  // Compute target pre-expiry date (or tomorrow if already close)
  const exp = new Date(`${warranty.expiryDate}T12:00:00Z`);
  exp.setUTCDate(exp.getUTCDate() - (warranty.autoAssignDaysBefore || 30));
  const todayIso = new Date().toISOString().slice(0, 10);
  const scheduledDate = exp.toISOString().slice(0, 10) > todayIso ? exp.toISOString().slice(0, 10) : '2026-12-29';

  const booking = {
    id: makeId('book'),
    serviceId: service.id,
    businessName: service.businessName,
    customerName: store.profile.memberName,
    preferredDate: scheduledDate,
    timeSlot: '09:00 – 11:00',
    notes: `[Auto-Assigned Pre-Expiry Warranty Check] ${warranty.itemName} (Model: ${warranty.model}, Serial: ${warranty.serialNumber}) expires ${warranty.expiryDate}.`,
    status: 'confirmed',
    createdAt: todayIso,
  };
  store.bookings.unshift(booking);

  const waText = `Hi ${service.providerName} (${service.businessName}), Home365AI auto-assigned a pre-expiry warranty inspection for ${warranty.itemName} (Model ${warranty.model}, Serial ${warranty.serialNumber}) at ${store.profile.postcode} before expiry on ${warranty.expiryDate}. Target slot: ${scheduledDate} (09:00–11:00).`;
  const waLink = buildWaLink(service.whatsapp, waText);
  const waMsg = {
    id: makeId('wmsg'),
    contactName: `${service.providerName} (${service.businessName})`,
    phone: service.whatsapp,
    category: 'Warranty Auto-Assign',
    body: waText,
    direction: 'outbound',
    status: 'delivered',
    channel: 'Auto-Assigned Trader Dispatch',
    sentAt: new Date().toISOString(),
    waLink,
  };
  store.whatsappMessages.unshift(waMsg);

  warranty.autoAssignStatus = 'assigned';
  persistStore();
  res.status(201).json({ warranty, booking, waLink });
});

app.delete('/api/warranties/:id', (req, res) => {
  const idx = store.warranties.findIndex((w) => w.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Warranty not found' });
  store.warranties.splice(idx, 1);
  persistStore();
  res.json({ ok: true });
});

// --- LOCAL SECURITY ALERTS & FINES ---
app.post('/api/security-alerts', (req, res) => {
  const { title, category, severity, location, advice } = req.body || {};
  const cleanTitle = cleanString(title, 120);
  if (!cleanTitle) return res.status(400).json({ error: 'Alert title is required.' });
  const alert = {
    id: makeId('sec'),
    title: cleanTitle,
    category: cleanString(category || 'Neighbourhood Crime', 40),
    severity: ['high', 'advisory', 'resolved'].includes(severity) ? severity : 'advisory',
    location: cleanString(location || `${store.profile.town}, ${store.profile.postcode}`, 70),
    reportedBy: store.profile.memberName,
    verified: false,
    reportedAt: new Date().toISOString(),
    confirmations: 1,
    confirmed: true,
    advice: cleanString(advice || 'Shared by a local resident for neighbourhood awareness.', 400),
  };
  store.securityAlerts.unshift(alert);
  persistStore();
  res.status(201).json(alert);
});

app.post('/api/security-alerts/:id/confirm', (req, res) => {
  const alert = store.securityAlerts.find((a) => a.id === req.params.id);
  if (!alert) return res.status(404).json({ error: 'Security alert not found' });
  alert.confirmed = !alert.confirmed;
  alert.confirmations = Math.max(0, alert.confirmations + (alert.confirmed ? 1 : -1));
  persistStore();
  res.json(alert);
});

app.post('/api/fines', (req, res) => {
  const { title, fineType, authority, reference, amountAtRisk, discountedAmount, dueDate, notes } = req.body || {};
  const cleanTitle = cleanString(title, 120);
  if (!cleanTitle) return res.status(400).json({ error: 'Fine/Alert title is required.' });
  const fine = {
    id: makeId('fine'),
    title: cleanTitle,
    fineType: cleanString(fineType || 'Parking / Bus Lane PCN', 50),
    authority: cleanString(authority || 'Local Council / DVLA', 60),
    reference: cleanString(reference || 'REF-PENDING', 40),
    amountAtRisk: Math.max(0, Math.round(Number(amountAtRisk) || 100)),
    discountedAmount: Math.max(0, Math.round(Number(discountedAmount) || 0)),
    dueDate: cleanString(dueDate || '2027-01-10', 20),
    status: 'action_needed',
    whatsappAlert: true,
    notes: cleanString(notes || '', 300),
  };
  store.fines.unshift(fine);
  persistStore();
  res.status(201).json(fine);
});

app.patch('/api/fines/:id', (req, res) => {
  const fine = store.fines.find((f) => f.id === req.params.id);
  if (!fine) return res.status(404).json({ error: 'Fine alert not found' });
  if (['action_needed', 'upcoming', 'appealing', 'resolved'].includes(req.body?.status)) {
    fine.status = req.body.status;
  }
  if (req.body?.whatsappAlert !== undefined) {
    fine.whatsappAlert = Boolean(req.body.whatsappAlert);
  }
  persistStore();
  res.json(fine);
});

app.delete('/api/fines/:id', (req, res) => {
  const idx = store.fines.findIndex((f) => f.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Fine alert not found' });
  store.fines.splice(idx, 1);
  persistStore();
  res.json({ ok: true });
});

// --- CALENDAR HOUSE WORKS ---
app.post('/api/house-works', (req, res) => {
  const { title, category, dueDate, frequency, assignedTo, estimatedCost } = req.body || {};
  const cleanTitle = cleanString(title, 110);
  if (!cleanTitle) return res.status(400).json({ error: 'House work title is required.' });
  const hw = {
    id: makeId('hw'),
    title: cleanTitle,
    category: cleanString(category || 'Maintenance', 40),
    dueDate: cleanString(dueDate || '2027-01-10', 20),
    frequency: cleanString(frequency || 'One-off', 30),
    assignedTo: cleanString(assignedTo || store.profile.memberName, 60),
    estimatedCost: Math.max(0, Math.round(Number(estimatedCost) || 0)),
    completed: false,
  };
  store.houseWorks.unshift(hw);
  persistStore();
  res.status(201).json(hw);
});

app.patch('/api/house-works/:id', (req, res) => {
  const hw = store.houseWorks.find((h) => h.id === req.params.id);
  if (!hw) return res.status(404).json({ error: 'House work not found' });
  hw.completed = req.body?.completed !== undefined ? Boolean(req.body.completed) : !hw.completed;
  persistStore();
  res.json(hw);
});

// --- CARS & PROPERTY MARKETPLACE ---
app.post('/api/listings', (req, res) => {
  const { type, transaction, title, price, location, sellerName, sellerWhatsapp, description, specs } = req.body || {};
  const cleanTitle = cleanString(title, 100);
  const numericPrice = Number(price);
  if (!cleanTitle || !Number.isFinite(numericPrice) || numericPrice <= 0) {
    return res.status(400).json({ error: 'Listing title and valid price are required.' });
  }
  const listingType = type === 'house' ? 'house' : 'car';
  const defaultImage = listingType === 'house' ? '/images/house-victorian.jpg' : '/images/car-ev-suv.jpg';
  const listing = {
    id: makeId('list'),
    slug: makeUniqueSlug(store.listings, `${cleanTitle}-${location || store.profile.town}`, 'listing'),
    type: listingType,
    transaction: transaction === 'rent' ? 'rent' : 'sale',
    title: cleanTitle,
    price: Math.round(numericPrice),
    location: cleanString(location || store.profile.town, 60),
    sellerName: cleanString(sellerName || store.profile.memberName, 60),
    sellerWhatsapp: cleanString(sellerWhatsapp || store.profile.whatsappNumber, 24),
    image: defaultImage,
    gallery: buildDefaultGallery({ id: 'new', type: listingType, image: defaultImage }),
    postedAt: new Date().toISOString().slice(0, 10),
    saved: false,
    verified: true,
    description: cleanString(
      description || 'Well-maintained listing posted directly by a verified Home365AI household.',
      500
    ),
    specs: specs && typeof specs === 'object' ? specs : {},
    inquiries: 0,
  };
  store.listings.unshift(listing);
  persistStore();
  res.status(201).json(listing);
});

app.patch('/api/listings/:id/save', (req, res) => {
  const listing = store.listings.find((l) => l.id === req.params.id);
  if (!listing) return res.status(404).json({ error: 'Listing not found' });
  listing.saved = !listing.saved;
  persistStore();
  res.json(listing);
});

app.post('/api/listings/:id/inquiries', (req, res) => {
  const listing = store.listings.find((l) => l.id === req.params.id);
  if (!listing) return res.status(404).json({ error: 'Listing not found' });
  listing.inquiries = (listing.inquiries || 0) + 1;
  const note =
    cleanString(req.body?.message, 400) ||
    `Hi ${listing.sellerName}, I saw your "${listing.title}" (£${listing.price.toLocaleString('en-GB')}) on Home365AI. Is it still available to view?`;
  const waLink = buildWaLink(listing.sellerWhatsapp, note);
  const logged = {
    id: makeId('wmsg'),
    contactName: `${listing.sellerName} (${listing.type === 'car' ? 'Car Seller' : 'Property Seller'})`,
    phone: listing.sellerWhatsapp,
    category: 'Marketplace',
    body: note,
    direction: 'outbound',
    status: 'delivered',
    channel: 'Click-to-Chat + Logged',
    sentAt: new Date().toISOString(),
    waLink,
  };
  store.whatsappMessages.unshift(logged);
  persistStore();
  res.status(201).json({ listing, message: logged, waLink });
});

app.delete('/api/listings/:id', (req, res) => {
  const idx = store.listings.findIndex((l) => l.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Listing not found' });
  store.listings.splice(idx, 1);
  persistStore();
  res.json({ ok: true });
});

// --- HOME SERVICE MARKETPLACE ---
app.post('/api/services', (req, res) => {
  const { businessName, providerName, category, startingPrice, coverage, accreditation, whatsapp, summary, warrantyPartner } =
    req.body || {};
  const cleanBusiness = cleanString(businessName, 80);
  if (!cleanBusiness) return res.status(400).json({ error: 'Business name is required.' });
  const price = Math.max(15, Math.round(Number(startingPrice) || 60));
  const service = {
    id: makeId('srv'),
    slug: makeUniqueSlug(store.services, `${cleanBusiness}-${coverage || store.profile.town}`, 'trader'),
    businessName: cleanBusiness,
    providerName: cleanString(providerName || store.profile.memberName, 60),
    category: cleanString(category || 'Handyman & Maintenance', 50),
    rating: 5.0,
    reviewCount: 1,
    startingPrice: price,
    priceUnit: `from £${price} / visit`,
    responseTime: 'Replies in ~30 mins',
    coverage: cleanString(coverage || store.profile.town, 80),
    accreditation: cleanString(accreditation || 'Verified Local Pro', 80),
    whatsapp: cleanString(whatsapp || store.profile.whatsappNumber, 24),
    warrantyPartner: Boolean(warrantyPartner),
    acceptingJobs: true,
    image: '/images/service-plumber.jpg',
    summary: cleanString(summary || 'Trusted local home specialist serving families across the neighbourhood.', 300),
    reviews: [],
  };
  store.services.unshift(service);
  persistStore();
  res.status(201).json(service);
});

app.patch('/api/services/:id', (req, res) => {
  const service = store.services.find((s) => s.id === req.params.id);
  if (!service) return res.status(404).json({ error: 'Service listing not found.' });
  const { acceptingJobs, warrantyPartner, startingPrice, summary, responseTime } = req.body || {};
  if (acceptingJobs !== undefined) service.acceptingJobs = Boolean(acceptingJobs);
  if (warrantyPartner !== undefined) service.warrantyPartner = Boolean(warrantyPartner);
  if (startingPrice !== undefined && Number.isFinite(Number(startingPrice)) && Number(startingPrice) >= 15) {
    service.startingPrice = Math.round(Number(startingPrice));
    service.priceUnit = `from £${service.startingPrice} / visit`;
  }
  if (summary) service.summary = cleanString(summary, 300);
  if (responseTime) service.responseTime = cleanString(responseTime, 40);
  persistStore();
  res.json(service);
});

// --- INVITE FRIENDS TO HOME365AI ---
app.post('/api/invites', (req, res) => {
  const { friendName, contact, suggestedRole, note } = req.body || {};
  const cleanName = cleanString(friendName, 70);
  const cleanContact = cleanString(contact, 90);
  if (!cleanName || !cleanContact) {
    return res.status(400).json({ error: 'Friend name and WhatsApp/email contact are required.' });
  }
  const role = ['homeowner', 'tenant', 'local_trader', 'community_host'].includes(suggestedRole)
    ? suggestedRole
    : 'homeowner';
  const inviteNote =
    cleanString(note, 320) ||
    `Hi ${cleanName}! Join me on Home365AI (${store.profile.town}) for home bills savings, vetted local traders, deals, and neighbourhood networking!`;
  const invite = {
    id: makeId('inv'),
    friendName: cleanName,
    contact: cleanContact,
    suggestedRole: role,
    note: inviteNote,
    status: 'sent',
    sentAt: new Date().toISOString().slice(0, 10),
  };
  store.friendInvites.unshift(invite);
  const waLink = buildWaLink(cleanContact.includes('@') ? '' : cleanContact, inviteNote);
  persistStore();
  res.status(201).json({ invite, waLink });
});

app.patch('/api/invites/:id', (req, res) => {
  const invite = store.friendInvites.find((i) => i.id === req.params.id);
  if (!invite) return res.status(404).json({ error: 'Invite not found' });
  if (['sent', 'joined'].includes(req.body?.status)) {
    invite.status = req.body.status;
  }
  persistStore();
  res.json(invite);
});

// --- PEOPLE NEXT DOOR & SOCIAL NETWORKING ---
app.post('/api/neighbours', (req, res) => {
  const { name, street, postcode, userType, roleLabel, bio, interests, whatsapp } = req.body || {};
  const cleanName = cleanString(name, 70);
  if (!cleanName) return res.status(400).json({ error: 'Neighbour name is required.' });
  const uType = ['homeowner', 'tenant', 'local_trader', 'community_host'].includes(userType)
    ? userType
    : 'homeowner';
  const neighbour = {
    id: makeId('nbr'),
    name: cleanName,
    street: cleanString(street || store.profile.town, 70),
    postcode: cleanString(postcode || store.profile.postcode, 16),
    distance: '0.1 mi away',
    userType: uType,
    roleLabel: cleanString(roleLabel || 'Local Neighbour', 60),
    bio: cleanString(bio || 'Happy to connect with neighbours for social meetups and local tips.', 320),
    interests: Array.isArray(interests)
      ? interests.map((x) => cleanString(x, 32)).filter(Boolean)
      : String(interests || 'Local Social,Coffee Mornings')
          .split(',')
          .map((x) => cleanString(x, 32))
          .filter(Boolean),
    whatsapp: cleanString(whatsapp || store.profile.whatsappNumber, 24),
    mutualCount: 1,
    connectionStatus: 'connected',
    inviteNote: 'Listed on People Next Door.',
  };
  store.neighbours.unshift(neighbour);
  persistStore();
  res.status(201).json(neighbour);
});

app.post('/api/neighbours/:id/connect', (req, res) => {
  const neighbour = store.neighbours.find((n) => n.id === req.params.id);
  if (!neighbour) return res.status(404).json({ error: 'Neighbour not found' });
  neighbour.connectionStatus = 'outgoing';
  neighbour.inviteNote =
    cleanString(req.body?.note, 280) ||
    `Hi ${neighbour.name}! I live nearby in ${store.profile.postcode} and would love to connect on Home365AI.`;
  persistStore();
  res.json(neighbour);
});

app.post('/api/neighbours/:id/respond', (req, res) => {
  const neighbour = store.neighbours.find((n) => n.id === req.params.id);
  if (!neighbour) return res.status(404).json({ error: 'Neighbour not found' });
  const action = req.body?.action;
  if (action === 'accept') {
    neighbour.connectionStatus = 'connected';
    neighbour.mutualCount = (neighbour.mutualCount || 0) + 1;
    // Also ensure accepted neighbour is easily reachable in WhatsApp contacts
    if (!store.whatsappContacts.some((c) => c.phone === neighbour.whatsapp)) {
      store.whatsappContacts.unshift({
        id: makeId('wa-c'),
        name: `${neighbour.name} (Neighbour)`,
        role: neighbour.roleLabel,
        phone: neighbour.whatsapp,
        group: false,
        tags: ['Neighbour', 'Social'],
      });
    }
  } else if (action === 'decline' || action === 'remove') {
    neighbour.connectionStatus = 'none';
  } else {
    return res.status(400).json({ error: 'Invalid response action.' });
  }
  persistStore();
  res.json(neighbour);
});

app.post('/api/bookings', (req, res) => {
  const { serviceId, preferredDate, timeSlot, notes, customerName } = req.body || {};
  const service = store.services.find((s) => s.id === serviceId);
  if (!service) return res.status(404).json({ error: 'Service provider not found.' });
  const booking = {
    id: makeId('book'),
    serviceId: service.id,
    businessName: service.businessName,
    customerName: cleanString(customerName || store.profile.memberName, 60),
    preferredDate: cleanString(preferredDate || '2026-12-29', 20),
    timeSlot: cleanString(timeSlot || '09:00 – 11:00', 30),
    notes: cleanString(notes || 'Quote and home visit requested via Home365AI.', 300),
    status: 'requested',
    createdAt: new Date().toISOString().slice(0, 10),
  };
  store.bookings.unshift(booking);
  const waText = `Hi ${service.providerName} (${service.businessName}), I just requested a booking on Home365AI for ${booking.preferredDate} (${booking.timeSlot}) at ${store.profile.postcode}. Details: ${booking.notes}`;
  const waLink = buildWaLink(service.whatsapp, waText);
  const logged = {
    id: makeId('wmsg'),
    contactName: `${service.providerName} (${service.businessName})`,
    phone: service.whatsapp,
    category: 'Home Services',
    body: waText,
    direction: 'outbound',
    status: 'delivered',
    channel: 'Click-to-Chat + Logged',
    sentAt: new Date().toISOString(),
    waLink,
  };
  store.whatsappMessages.unshift(logged);
  persistStore();
  res.status(201).json({ booking, waLink, message: logged });
});

app.patch('/api/bookings/:id', (req, res) => {
  const booking = store.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  if (['requested', 'confirmed', 'completed', 'cancelled'].includes(req.body?.status)) {
    booking.status = req.body.status;
  }
  persistStore();
  res.json(booking);
});

app.post('/api/services/:id/reviews', (req, res) => {
  const service = store.services.find((s) => s.id === req.params.id);
  if (!service) return res.status(404).json({ error: 'Service provider not found.' });
  const comment = cleanString(req.body?.comment, 300);
  const rating = Math.min(5, Math.max(1, Number(req.body?.rating) || 5));
  if (!comment) return res.status(400).json({ error: 'Review comment is required.' });
  const review = {
    id: makeId('rev'),
    author: cleanString(req.body?.author || store.profile.memberName, 60),
    rating,
    date: new Date().toISOString().slice(0, 10),
    comment,
  };
  service.reviews.unshift(review);
  service.reviewCount += 1;
  service.rating = Math.round(((service.rating * (service.reviewCount - 1) + rating) / service.reviewCount) * 10) / 10;
  persistStore();
  res.status(201).json(service);
});

// --- WHATSAPP COMMUNICATION SYSTEM ---
app.post('/api/whatsapp/contacts', (req, res) => {
  const { name, role, phone, group, tags } = req.body || {};
  const cleanName = cleanString(name, 70);
  const cleanPhone = cleanString(phone, 24);
  if (!cleanName || !cleanPhone) {
    return res.status(400).json({ error: 'Contact name and WhatsApp phone number are required.' });
  }
  const contact = {
    id: makeId('wa-c'),
    name: cleanName,
    role: cleanString(role || 'Household Contact', 50),
    phone: cleanPhone,
    group: Boolean(group),
    tags: Array.isArray(tags) ? tags.map((t) => cleanString(t, 24)).filter(Boolean) : ['Household'],
  };
  store.whatsappContacts.unshift(contact);
  persistStore();
  res.status(201).json(contact);
});

app.post('/api/whatsapp/templates', (req, res) => {
  const { name, category, body } = req.body || {};
  const cleanName = cleanString(name, 70);
  const cleanBody = cleanString(body, 600);
  if (!cleanName || !cleanBody) {
    return res.status(400).json({ error: 'Template name and body are required.' });
  }
  const tpl = {
    id: makeId('tpl'),
    name: cleanName,
    category: cleanString(category || 'Household', 40),
    body: cleanBody,
  };
  store.whatsappTemplates.unshift(tpl);
  persistStore();
  res.status(201).json(tpl);
});

app.post('/api/whatsapp/send', async (req, res) => {
  const { contactName, phone, category, body } = req.body || {};
  const cleanBody = cleanString(body, 1000);
  const cleanPhone = cleanString(phone, 24);
  if (!cleanBody || !cleanPhone) {
    return res.status(400).json({ error: 'Recipient phone number and message text are required.' });
  }

  let channel = 'Click-to-Chat + Logged';
  let status = 'delivered';

  if (process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID) {
    try {
      const apiRes = await fetch(
        `https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_ID}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: normalizePhone(cleanPhone),
            type: 'text',
            text: { body: cleanBody },
          }),
        }
      );
      if (apiRes.ok) {
        channel = 'WhatsApp Cloud API';
        status = 'sent';
      } else {
        channel = 'Click-to-Chat Fallback';
      }
    } catch {
      channel = 'Click-to-Chat Fallback';
    }
  }

  const waLink = buildWaLink(cleanPhone, cleanBody);
  const msg = {
    id: makeId('wmsg'),
    contactName: cleanString(contactName || cleanPhone, 80),
    phone: cleanPhone,
    category: cleanString(category || 'Household', 40),
    body: cleanBody,
    direction: 'outbound',
    status,
    channel,
    sentAt: new Date().toISOString(),
    waLink,
  };
  store.whatsappMessages.unshift(msg);
  persistStore();
  res.status(201).json(msg);
});

// --- HOME & CHILD MANAGEMENT + POINTS + TRAVEL + EVENTS ---
app.post('/api/children', (req, res) => {
  const { name, age, school, yearGroup, allergies, emergencyContact, club } = req.body || {};
  const cleanName = cleanString(name, 70);
  if (!cleanName) return res.status(400).json({ error: 'Child name is required.' });
  const child = {
    id: makeId('child'),
    name: cleanName,
    age: Math.max(0, Math.min(18, Number(age) || 7)),
    school: cleanString(school || 'Local Primary School', 80),
    yearGroup: cleanString(yearGroup || 'Year 2', 30),
    allergies: cleanString(allergies || 'None recorded', 140),
    emergencyContact: cleanString(
      emergencyContact || `${store.profile.memberName} (${store.profile.whatsappNumber})`,
      90
    ),
    rewardStars: 0,
    clubs: club ? [{ day: 'Wednesday', time: '16:00', activity: cleanString(club, 80) }] : [],
    achievements: [],
    redeemedRewards: [],
  };
  store.children.push(child);
  persistStore();
  res.status(201).json(child);
});

app.post('/api/children/:id/achievements', (req, res) => {
  const child = store.children.find((c) => c.id === req.params.id);
  if (!child) return res.status(404).json({ error: 'Child profile not found' });
  const { type, title, points } = req.body || {};
  const cleanTitle = cleanString(title, 120);
  const pts = Math.max(1, Math.min(50, Math.round(Number(points) || 5)));
  if (!cleanTitle) return res.status(400).json({ error: 'Achievement title is required.' });
  const validType = ['Task', 'Activity', 'Homework', 'School Result'].includes(type) ? type : 'Task';
  const entry = {
    id: makeId('ach'),
    type: validType,
    title: cleanTitle,
    points: pts,
    date: new Date().toISOString().slice(0, 10),
  };
  child.achievements = child.achievements || [];
  child.achievements.unshift(entry);
  child.rewardStars = (child.rewardStars || 0) + pts;
  persistStore();
  res.status(201).json(child);
});

app.post('/api/children/:id/redeem', (req, res) => {
  const child = store.children.find((c) => c.id === req.params.id);
  if (!child) return res.status(404).json({ error: 'Child profile not found' });
  const reward = store.childRewards.find((r) => r.id === req.body?.rewardId);
  if (!reward) return res.status(404).json({ error: 'Reward not found' });
  if ((child.rewardStars || 0) < reward.cost) {
    return res.status(400).json({ error: `${child.name} needs ${reward.cost - (child.rewardStars || 0)} more points.` });
  }
  child.rewardStars -= reward.cost;
  child.redeemedRewards = child.redeemedRewards || [];
  child.redeemedRewards.unshift({
    id: makeId('red'),
    title: reward.title,
    cost: reward.cost,
    date: new Date().toISOString().slice(0, 10),
  });
  persistStore();
  res.json(child);
});

app.post('/api/tasks', (req, res) => {
  const { title, assignee, category, dueDate, stars } = req.body || {};
  const cleanTitle = cleanString(title, 120);
  if (!cleanTitle) return res.status(400).json({ error: 'Task title is required.' });
  const task = {
    id: makeId('task'),
    title: cleanTitle,
    assignee: cleanString(assignee || store.profile.memberName, 40),
    category: category === 'Child' ? 'Child' : 'Home',
    dueDate: cleanString(dueDate || new Date().toISOString().slice(0, 10), 20),
    completed: false,
    stars: Math.max(0, Math.min(25, Number(stars) || 0)),
  };
  store.tasks.unshift(task);
  persistStore();
  res.status(201).json(task);
});

app.patch('/api/tasks/:id', (req, res) => {
  const task = store.tasks.find((t) => t.id === req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  const wasCompleted = task.completed;
  task.completed = req.body?.completed !== undefined ? Boolean(req.body.completed) : !task.completed;
  if (task.category === 'Child' && task.stars > 0 && wasCompleted !== task.completed) {
    const child = store.children.find((c) => c.name.toLowerCase().startsWith(task.assignee.toLowerCase()));
    if (child) {
      child.rewardStars = Math.max(0, child.rewardStars + (task.completed ? task.stars : -task.stars));
    }
  }
  persistStore();
  res.json({ task, children: store.children });
});

app.delete('/api/tasks/:id', (req, res) => {
  const idx = store.tasks.findIndex((t) => t.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Task not found' });
  store.tasks.splice(idx, 1);
  persistStore();
  res.json({ ok: true });
});

app.post('/api/events', (req, res) => {
  const { title, date, time, location, scope, description } = req.body || {};
  const cleanTitle = cleanString(title, 100);
  if (!cleanTitle) return res.status(400).json({ error: 'Event title is required.' });
  const event = {
    id: makeId('evt'),
    slug: makeUniqueSlug(store.events, `${cleanTitle}-${location || store.profile.town}`, 'event'),
    title: cleanTitle,
    date: cleanString(date || '2027-01-15', 20),
    time: cleanString(time || '10:00 – 12:00', 30),
    location: cleanString(location || store.profile.town, 80),
    scope: scope === 'Community' ? 'Community' : 'Family & Child',
    host: store.profile.householdName,
    attendees: 1,
    rsvpStatus: 'going',
    image: scope === 'Community' ? '/images/community-fair.jpg' : '',
    description: cleanString(description || '', 360),
  };
  store.events.unshift(event);
  persistStore();
  res.status(201).json(event);
});

app.post('/api/events/:id/rsvp', (req, res) => {
  const event = store.events.find((e) => e.id === req.params.id);
  if (!event) return res.status(404).json({ error: 'Event not found' });
  const nextStatus = ['going', 'interested', 'none'].includes(req.body?.status) ? req.body.status : 'going';
  const wasGoing = event.rsvpStatus === 'going';
  const willGo = nextStatus === 'going';
  event.rsvpStatus = nextStatus;
  if (!wasGoing && willGo) event.attendees += 1;
  if (wasGoing && !willGo) event.attendees = Math.max(0, event.attendees - 1);
  persistStore();
  res.json(event);
});

// --- FAMILY TRAVEL IDEAS ---
app.post('/api/travel-ideas', (req, res) => {
  const { title, destination, region, duration, bestSeason, estimatedBudget, kidAges, travelTime, moneySavingTip } =
    req.body || {};
  const cleanTitle = cleanString(title, 110);
  if (!cleanTitle) return res.status(400).json({ error: 'Travel idea title is required.' });
  const idea = {
    id: makeId('trv'),
    slug: makeUniqueSlug(store.travelIdeas, `${cleanTitle}-${destination || 'uk'}`, 'travel'),
    title: cleanTitle,
    destination: cleanString(destination || 'UK Countryside', 70),
    region: cleanString(region || 'UK Getaway', 40),
    duration: cleanString(duration || '3 nights', 30),
    bestSeason: cleanString(bestSeason || 'Spring / Summer', 40),
    estimatedBudget: Math.max(50, Math.round(Number(estimatedBudget) || 450)),
    kidAges: cleanString(kidAges || 'All ages', 30),
    travelTime: cleanString(travelTime || '2h 30m from London', 60),
    image: '/images/travel-cornwall.jpg',
    saved: true,
    moneySavingTip: cleanString(
      moneySavingTip || 'Use Family & Friends Railcard and off-peak advance fares.',
      260
    ),
    highlights: ['Family-friendly walks', 'Budget-friendly self-catering'],
  };
  store.travelIdeas.unshift(idea);
  persistStore();
  res.status(201).json(idea);
});

app.patch('/api/travel-ideas/:id/save', (req, res) => {
  const idea = store.travelIdeas.find((t) => t.id === req.params.id);
  if (!idea) return res.status(404).json({ error: 'Travel idea not found' });
  idea.saved = !idea.saved;
  persistStore();
  res.json(idea);
});

// --- DISCUSSION BOARD ---
app.post('/api/discussions', (req, res) => {
  const { title, category, body, author } = req.body || {};
  const cleanTitle = cleanString(title, 140);
  const cleanBody = cleanString(body, 1500);
  if (!cleanTitle || !cleanBody) {
    return res.status(400).json({ error: 'Discussion title and message are required.' });
  }
  const post = {
    id: makeId('disc'),
    slug: makeUniqueSlug(store.discussions, `${cleanTitle}-${store.profile.postcode.split(' ')[0] || 'uk'}`, 'thread'),
    title: cleanTitle,
    category: cleanString(category || 'Local Recommendations', 50),
    author: cleanString(author || store.profile.memberName, 60),
    postcode: store.profile.postcode.split(' ')[0] || 'TW9',
    createdAt: new Date().toISOString(),
    upvotes: 1,
    upvoted: true,
    body: cleanBody,
    replies: [],
  };
  store.discussions.unshift(post);
  persistStore();
  res.status(201).json(post);
});

app.post('/api/discussions/:id/upvote', (req, res) => {
  const post = store.discussions.find((d) => d.id === req.params.id);
  if (!post) return res.status(404).json({ error: 'Discussion not found' });
  post.upvoted = !post.upvoted;
  post.upvotes = Math.max(0, post.upvotes + (post.upvoted ? 1 : -1));
  persistStore();
  res.json(post);
});

app.post('/api/discussions/:id/replies', (req, res) => {
  const post = store.discussions.find((d) => d.id === req.params.id);
  if (!post) return res.status(404).json({ error: 'Discussion not found' });
  const body = cleanString(req.body?.body, 1000);
  if (!body) return res.status(400).json({ error: 'Reply text is required.' });
  const reply = {
    id: makeId('rep'),
    author: cleanString(req.body?.author || store.profile.memberName, 60),
    createdAt: new Date().toISOString(),
    body,
  };
  post.replies.push(reply);
  persistStore();
  res.status(201).json(post);
});

// --- AI AGENTIC ENGINE ---
app.post('/api/agent/run', (req, res) => {
  const { prompt, missionId } = req.body || {};
  const cleanPrompt = cleanString(prompt || '', 300);
  if (!cleanPrompt && !missionId) {
    return res.status(400).json({ error: 'Please enter a task or choose an AI Agent mission.' });
  }
  const run = executeAgentMission({ store, prompt: cleanPrompt, missionId });
  persistStore();
  res.status(201).json({ run });
});

app.patch('/api/agent/rules/:id', (req, res) => {
  const rule = (store.agentRules || []).find((r) => r.id === req.params.id);
  if (!rule) return res.status(404).json({ error: 'Automation rule not found' });
  rule.enabled = req.body?.enabled !== undefined ? Boolean(req.body.enabled) : !rule.enabled;
  persistStore();
  res.json(rule);
});

app.post('/api/agent/autopilot', (_req, res) => {
  const role = store.profile?.userType || store.profile?.residencyType || 'homeowner';
  const activeRules = (store.agentRules || []).filter(
    (r) => r.enabled && (r.audience === 'all' || r.audience === role)
  );
  const runs = [];
  const nowIso = new Date().toISOString();
  for (const rule of activeRules) {
    const run = executeAgentMission({
      store,
      prompt: `[Autopilot] ${rule.name}`,
      missionId: rule.missionId,
    });
    rule.lastRunAt = nowIso;
    runs.push(run);
  }
  persistStore();
  res.status(201).json({ executedCount: runs.length, runs });
});

// --- STRIPE PAYMENT GATEWAY ---
app.post('/api/payments/create-checkout-session', async (req, res) => {
  const { paymentType, referenceId, billingCycle } = req.body || {};
  const stripeCfg = store.frontendConfig?.stripeConfig || createDefaultFrontendConfig().stripeConfig;
  const user = getCurrentUser(req);

  let itemTitle = '';
  let amount = 0;
  let cycle = billingCycle === 'annual' ? 'annual' : 'monthly';

  if (paymentType === 'membership') {
    const plan = store.membershipPlans.find((p) => p.id === referenceId);
    if (!plan || plan.id === 'free') {
      return res.status(400).json({ error: 'Select a paid membership plan (Plus or Family Pro) for Stripe Checkout.' });
    }
    amount = cycle === 'annual' ? Number(plan.annualPrice) : Number(plan.monthlyPrice);
    itemTitle = `${plan.name} Membership (${cycle === 'annual' ? 'Annual' : 'Monthly'})`;
  } else if (paymentType === 'listing_boost') {
    const listing = store.listings.find((l) => l.id === referenceId);
    if (!listing) return res.status(404).json({ error: 'Listing not found.' });
    amount = Number(stripeCfg.listingBoostPrice) || 19.99;
    itemTitle = `Featured Gallery Boost (30 Days) — ${listing.title}`;
  } else if (paymentType === 'trader_spotlight') {
    const srv = store.services.find((s) => s.id === referenceId);
    if (!srv) return res.status(404).json({ error: 'Trade service not found.' });
    amount = Number(stripeCfg.traderSpotlightPrice) || 29.99;
    itemTitle = `Local Trader Verified Spotlight (30 Days) — ${srv.businessName}`;
  } else if (paymentType === 'service_deposit') {
    const bk = store.bookings.find((b) => b.id === referenceId);
    if (!bk) return res.status(404).json({ error: 'Booking not found.' });
    amount = Number(stripeCfg.serviceDepositPrice) || 25.0;
    itemTitle = `Refundable Booking Deposit — ${bk.businessName}`;
  } else {
    return res.status(400).json({ error: 'Unsupported payment type.' });
  }

  amount = Math.round(amount * 100) / 100;
  const customerName = user?.name || store.profile.memberName;
  const customerEmail = user?.email || 'member@home365.uk';
  const customerRole = user?.userType || store.profile.userType || 'homeowner';
  const baseUrl = `${req.protocol}://${req.get('host')}`;

  const activeStripe = getStripeClient();
  if (activeStripe) {
    try {
      const session = await activeStripe.checkout.sessions.create({
        mode: 'payment',
        payment_method_types: ['card'],
        customer_email: customerEmail,
        line_items: [
          {
            price_data: {
              currency: 'gbp',
              product_data: { name: itemTitle },
              unit_amount: Math.round(amount * 100),
            },
            quantity: 1,
          },
        ],
        metadata: {
          paymentType,
          referenceId: String(referenceId || ''),
          billingCycle: cycle,
          userId: user?.id || 'guest',
        },
        success_url: `${baseUrl}/?payment_status=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${baseUrl}/?payment_status=cancelled`,
      });

      const payment = {
        id: makeId('pay'),
        sessionId: session.id,
        userId: user?.id || 'guest',
        customerName,
        customerEmail,
        userType: customerRole,
        paymentType,
        billingCycle: cycle,
        itemTitle,
        amount,
        currency: 'GBP',
        status: 'pending',
        gatewayMode: 'Stripe Checkout API',
        cardLast4: '',
        referenceId: String(referenceId || ''),
        fulfilled: false,
        createdAt: new Date().toISOString(),
      };
      store.payments.unshift(payment);
      persistStore();
      return res.status(201).json({ mode: 'stripe_live', checkoutUrl: session.url, sessionId: session.id, payment });
    } catch (err) {
      return res.status(502).json({
        error: `Stripe Checkout session error: ${err instanceof Error ? err.message : 'Unable to reach Stripe'}`,
      });
    }
  }

  // Local Stripe Test Sandbox Checkout Session
  const sessionId = `cs_test_${crypto.randomBytes(8).toString('hex')}`;
  const payment = {
    id: makeId('pay'),
    sessionId,
    userId: user?.id || 'guest',
    customerName,
    customerEmail,
    userType: customerRole,
    paymentType,
    billingCycle: cycle,
    itemTitle,
    amount,
    currency: 'GBP',
    status: 'pending',
    gatewayMode: 'Stripe Test Sandbox',
    cardLast4: '',
    referenceId: String(referenceId || ''),
    fulfilled: false,
    createdAt: new Date().toISOString(),
  };
  store.payments.unshift(payment);
  persistStore();
  return res.status(201).json({ mode: 'stripe_sandbox', sessionId, payment });
});

app.post('/api/payments/confirm-sandbox', (req, res) => {
  const { sessionId, cardLast4, cardholderName, billingEmail } = req.body || {};
  const payment = (store.payments || []).find((p) => p.sessionId === sessionId);
  if (!payment) return res.status(404).json({ error: 'Checkout session not found.' });
  const digits = String(cardLast4 || '4242').replace(/[^\d]/g, '').slice(-4) || '4242';
  payment.status = 'succeeded';
  payment.cardLast4 = digits;
  if (cardholderName) payment.customerName = cleanString(cardholderName, 70);
  if (billingEmail) payment.customerEmail = cleanString(billingEmail, 120);
  fulfillPaymentEntitlement(payment);
  persistStore();
  res.json({ ok: true, payment, profile: store.profile });
});

app.post('/api/payments/verify-session', async (req, res) => {
  const { sessionId } = req.body || {};
  const payment = (store.payments || []).find((p) => p.sessionId === sessionId);
  if (!payment) return res.status(404).json({ error: 'Payment session not found.' });
  const activeStripe = getStripeClient();
  if (activeStripe && !String(sessionId).startsWith('cs_test_local')) {
    try {
      const session = await activeStripe.checkout.sessions.retrieve(sessionId);
      if (session.payment_status === 'paid') {
        payment.status = 'succeeded';
        payment.paymentIntentId = typeof session.payment_intent === 'string' ? session.payment_intent : '';
        fulfillPaymentEntitlement(payment);
        persistStore();
      }
    } catch (err) {
      return res.status(502).json({ error: err instanceof Error ? err.message : 'Unable to verify Stripe session' });
    }
  }
  res.json({ payment, profile: store.profile });
});

// --- ADMIN STUDIO (FRONTEND CMS, USERS, STRIPE KEYS & AI CONTENT STUDIO) ---
app.get('/api/admin/overview', requireAdmin, (req, res) => {
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const payments = store.payments || [];
  const succeeded = payments.filter((p) => p.status === 'succeeded');
  const grossRevenue = Math.round(succeeded.reduce((s, p) => s + Number(p.amount || 0), 0) * 100) / 100;
  const revenueByType = {};
  for (const p of succeeded) {
    revenueByType[p.paymentType] = Math.round(((revenueByType[p.paymentType] || 0) + Number(p.amount || 0)) * 100) / 100;
  }
  const sitemapSummary = getSitemapSummary(baseUrl);
  const stripeGateway = getStripeGatewayStatus(baseUrl);
  let datastoreBytes = 0;
  try {
    if (fs.existsSync(DATA_FILE)) datastoreBytes = fs.statSync(DATA_FILE).size;
  } catch {
    datastoreBytes = 0;
  }
  res.json({
    users: store.users.map(sanitizeUser),
    frontendConfig: store.frontendConfig,
    membershipPlans: store.membershipPlans,
    payments,
    stripeGateway,
    sitemapSummary,
    adminAuditLog: (store.adminAuditLog || []).slice(0, 40),
    systemHealth: {
      uptimeSeconds: Math.round(process.uptime()),
      nodeVersion: process.version,
      datastoreBytes,
      sitemapUrls: sitemapSummary.totalUrls,
      stripeMode: stripeGateway.mode,
      whatsappMode:
        process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID
          ? 'WhatsApp Cloud API'
          : 'Click-to-Chat + Dispatch Log',
      aiEngineMode: process.env.GEMINI_API_KEY
        ? 'Gemini Live + UK Domain Engine'
        : 'Built-In UK SEO/GEO Domain Engine',
      collections: {
        users: store.users.length,
        listings: store.listings.length,
        services: store.services.length,
        deals: (store.deals || []).length,
        guides: (store.contentGuides || []).length,
        benefits: (store.govtBenefits || []).length,
        updates: (store.latestUpdates || []).length,
        events: (store.events || []).length,
        discussions: (store.discussions || []).length,
        payments: payments.length,
      },
    },
    metrics: {
      totalUsers: store.users.length,
      grossRevenue,
      succeededCount: succeeded.length,
      refundedCount: payments.filter((p) => p.status === 'refunded').length,
      revenueByType,
      listingsCount: store.listings.length,
      servicesCount: store.services.length,
      dealsCount: (store.deals || []).length,
      guidesCount: (store.contentGuides || []).length,
    },
  });
});

// Admin Stripe API Keys Management (stored securely in data/stripe-keys.json, never returning raw secret)
app.get('/api/admin/stripe-keys', requireAdmin, (req, res) => {
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  res.json(getStripeGatewayStatus(baseUrl));
});

app.post('/api/admin/stripe-keys', requireAdmin, (req, res) => {
  const { publishableKey, secretKey, webhookSecret } = req.body || {};
  const existing = readSavedStripeKeys();
  const next = { ...existing };

  if (publishableKey !== undefined) {
    const cleanPk = cleanString(publishableKey, 160);
    if (cleanPk && !/^pk_(test|live)_/.test(cleanPk)) {
      return res.status(400).json({ error: 'Stripe Publishable Key must start with pk_test_ or pk_live_.' });
    }
    next.publishableKey = cleanPk;
  }
  if (secretKey !== undefined) {
    const cleanSk = cleanString(secretKey, 160);
    if (cleanSk && !/^(sk|rk)_(test|live)_/.test(cleanSk)) {
      return res.status(400).json({ error: 'Stripe Secret Key must start with sk_test_, sk_live_, rk_test_, or rk_live_.' });
    }
    next.secretKey = cleanSk;
  }
  if (webhookSecret !== undefined) {
    const cleanWh = cleanString(webhookSecret, 160);
    if (cleanWh && !/^whsec_/.test(cleanWh)) {
      return res.status(400).json({ error: 'Stripe Webhook Signing Secret must start with whsec_.' });
    }
    next.webhookSecret = cleanWh;
  }
  next.updatedAt = new Date().toISOString();
  saveStripeKeysToDisk(next);
  // Hot-refresh cached Stripe client immediately
  cachedStripeSecret = '';
  cachedStripeClient = null;
  getStripeClient();

  const baseUrl = `${req.protocol}://${req.get('host')}`;
  res.json({ ok: true, stripeGateway: getStripeGatewayStatus(baseUrl) });
});

app.post('/api/admin/stripe-keys/test', requireAdmin, async (req, res) => {
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const status = getStripeGatewayStatus(baseUrl);
  const client = getStripeClient();
  if (!client) {
    return res.json({
      ok: true,
      mode: 'sandbox',
      message: 'No Stripe Secret Key configured yet — running in local Stripe Test Sandbox mode.',
      stripeGateway: status,
    });
  }
  try {
    const balance = await client.balance.retrieve();
    const currencies = (balance.available || []).map((b) => b.currency.toUpperCase()).join(', ') || 'GBP';
    return res.json({
      ok: true,
      mode: status.keyMode,
      message: `Stripe ${status.keyMode.toUpperCase()} API verified successfully! Active currencies: ${currencies}.`,
      stripeGateway: status,
    });
  } catch (err) {
    return res.status(200).json({
      ok: false,
      mode: status.keyMode,
      message: `Key saved (${status.secretKeyMasked}), but live Stripe API check returned: ${
        err instanceof Error ? err.message : 'Unable to reach api.stripe.com'
      }`,
      stripeGateway: status,
    });
  }
});

app.delete('/api/admin/stripe-keys', requireAdmin, (req, res) => {
  try {
    if (fs.existsSync(STRIPE_KEYS_FILE)) fs.unlinkSync(STRIPE_KEYS_FILE);
  } catch {
    // ignore
  }
  cachedStripeSecret = '';
  cachedStripeClient = null;
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  res.json({ ok: true, stripeGateway: getStripeGatewayStatus(baseUrl) });
});

// Admin AI Content Studio (Generate useful SEO/GEO content + Publish & Auto-Index to Sitemap.xml)
app.post('/api/admin/ai-content/generate', requireAdmin, async (req, res) => {
  const { contentType, topic, region, postcode, audience, tone, customNotes } = req.body || {};
  const generated = await generateAiContent({
    contentType: ['guide', 'deal', 'event', 'travel', 'discussion'].includes(contentType) ? contentType : 'guide',
    topic,
    region: region || store.profile.town,
    postcode: postcode || store.profile.postcode.split(' ')[0] || 'TW9',
    audience,
    tone,
    customNotes,
  });
  res.json(generated);
});

app.post('/api/admin/ai-content/publish', requireAdmin, (req, res) => {
  const { contentType, draft } = req.body || {};
  if (!draft || typeof draft !== 'object') {
    return res.status(400).json({ error: 'Content draft payload is required.' });
  }
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const todayIso = new Date().toISOString().slice(0, 10);
  let dedicatedPath = '/';
  let item = null;

  if (contentType === 'deal') {
    const slug = makeUniqueSlug(store.deals, draft.slug || draft.title, 'deal');
    item = {
      id: makeId('deal'),
      slug,
      title: cleanString(draft.title || 'Exclusive Local Offer', 120),
      brand: cleanString(draft.brand || 'Local Partner', 60),
      category: cleanString(draft.category || 'Home & Services', 40),
      discountBadge: cleanString(draft.discountBadge || '20% OFF', 24),
      voucherCode: cleanString(draft.voucherCode || 'HOME365AI', 30).toUpperCase(),
      memberTier: draft.memberTier === 'plus' ? 'plus' : 'free',
      estimatedSaving: Math.max(5, Math.round(Number(draft.estimatedSaving) || 40)),
      expiresAt: cleanString(draft.expiresAt || '2027-03-31', 20),
      claims: 1,
      summary: cleanString(draft.summary || '', 300),
      terms: cleanString(draft.terms || 'Valid for Home365AI members.', 240),
    };
    store.deals.unshift(item);
    dedicatedPath = `/deals/${slug}`;
  } else if (contentType === 'event') {
    const slug = makeUniqueSlug(store.events, draft.slug || draft.title, 'event');
    item = {
      id: makeId('evt'),
      slug,
      title: cleanString(draft.title || 'Neighbourhood Workshop', 110),
      date: cleanString(draft.date || todayIso, 20),
      time: cleanString(draft.time || '10:00 – 12:00', 30),
      location: cleanString(draft.location || store.profile.town, 80),
      scope: draft.scope === 'Family & Child' ? 'Family & Child' : 'Community',
      host: cleanString(draft.host || 'Home365AI Editorial Team', 60),
      attendees: 1,
      rsvpStatus: 'going',
      image: cleanString(draft.image || '/images/community-fair.jpg', 120),
      description: cleanString(draft.description || '', 400),
    };
    store.events.unshift(item);
    dedicatedPath = `/events/${slug}`;
  } else if (contentType === 'travel') {
    const slug = makeUniqueSlug(store.travelIdeas, draft.slug || draft.title, 'travel');
    item = {
      id: makeId('trv'),
      slug,
      title: cleanString(draft.title || 'UK Family Break', 110),
      destination: cleanString(draft.destination || 'Surrey & Coast', 70),
      region: cleanString(draft.region || 'UK Getaway', 50),
      duration: cleanString(draft.duration || '2 Nights', 30),
      bestSeason: cleanString(draft.bestSeason || 'Spring & Half-Term', 40),
      estimatedBudget: Math.max(50, Math.round(Number(draft.estimatedBudget) || 295)),
      kidAges: cleanString(draft.kidAges || 'Ages 4–13', 30),
      travelTime: cleanString(draft.travelTime || '1h 45m', 60),
      image: cleanString(draft.image || '/images/travel-cornwall.jpg', 120),
      saved: true,
      moneySavingTip: cleanString(draft.moneySavingTip || '', 300),
      highlights: Array.isArray(draft.highlights)
        ? draft.highlights.slice(0, 5).map((h) => cleanString(h, 140)).filter(Boolean)
        : ['Family trails', 'Budget-friendly local dining'],
    };
    store.travelIdeas.unshift(item);
    dedicatedPath = `/travel/${slug}`;
  } else if (contentType === 'discussion') {
    const slug = makeUniqueSlug(store.discussions, draft.slug || draft.title, 'thread');
    item = {
      id: makeId('disc'),
      slug,
      title: cleanString(draft.title || 'Local Community Q&A', 140),
      category: cleanString(draft.category || 'Local Recommendations', 50),
      author: req.adminUser?.name || 'Home365AI Admin',
      postcode: cleanString(draft.postcode || 'TW9', 16),
      createdAt: new Date().toISOString(),
      upvotes: 1,
      upvoted: true,
      body: cleanString(draft.body || '', 1500),
      replies: [],
    };
    store.discussions.unshift(item);
    dedicatedPath = `/community/${slug}`;
  } else {
    const slug = makeUniqueSlug(store.contentGuides, draft.slug || draft.title, 'guide');
    item = {
      id: makeId('guide'),
      slug,
      title: cleanString(draft.title || 'UK Household Guide', 140),
      category: cleanString(draft.category || 'Home Bills & Energy', 50),
      audience: cleanString(draft.audience || 'Home Members', 50),
      region: cleanString(draft.region || 'United Kingdom', 60),
      readTime: cleanString(draft.readTime || '5 min read', 24),
      updatedAt: todayIso,
      author: cleanString(draft.author || 'Home365AI Editorial & AI Studio', 60),
      metaDescription: cleanString(draft.metaDescription || draft.quickAnswer || draft.title, 220),
      quickAnswer: cleanString(draft.quickAnswer || '', 600),
      keyFacts: Array.isArray(draft.keyFacts)
        ? draft.keyFacts.slice(0, 6).map((k) => cleanString(k, 220)).filter(Boolean)
        : [],
      sections: Array.isArray(draft.sections) && draft.sections.length > 0
        ? draft.sections.slice(0, 6).map((s) => ({
            heading: cleanString(s.heading, 120),
            body: cleanString(s.body, 1800),
          }))
        : [{ heading: 'Practical Steps', body: cleanString(draft.quickAnswer || '', 1500) }],
      faqs: Array.isArray(draft.faqs)
        ? draft.faqs.slice(0, 5).map((f) => ({
            question: cleanString(f.question, 180),
            answer: cleanString(f.answer, 450),
          }))
        : [],
    };
    store.contentGuides.unshift(item);
    dedicatedPath = `/guides/${slug}`;
  }

  logAdminAction(req, 'AI_PUBLISH', `Published AI ${contentType || 'guide'} at ${dedicatedPath}.`);
  persistStore();
  const sitemapSummary = getSitemapSummary(baseUrl);
  res.status(201).json({
    ok: true,
    contentType: contentType || 'guide',
    item,
    dedicatedPath,
    dedicatedUrl: `${baseUrl}${dedicatedPath}`,
    sitemapSummary,
  });
});

app.patch('/api/admin/frontend', requireAdmin, (req, res) => {
  const body = req.body || {};
  const cfg = store.frontendConfig || createDefaultFrontendConfig();
  if (body.siteName) cfg.siteName = cleanString(body.siteName, 40);
  if (body.tagline !== undefined) cfg.tagline = cleanString(body.tagline, 60);
  if (body.supportEmail) cfg.supportEmail = cleanString(body.supportEmail, 100);
  if (['forest', 'navy', 'terracotta', 'emerald'].includes(body.themePreset)) {
    cfg.themePreset = body.themePreset;
  }
  if (body.announcementEnabled !== undefined) cfg.announcementEnabled = Boolean(body.announcementEnabled);
  if (body.announcementText !== undefined) cfg.announcementText = cleanString(body.announcementText, 240);
  if (body.announcementCtaLabel !== undefined) cfg.announcementCtaLabel = cleanString(body.announcementCtaLabel, 40);
  if (body.announcementCtaTab) cfg.announcementCtaTab = cleanString(body.announcementCtaTab, 30);
  if (body.heroHeadline) cfg.heroHeadline = cleanString(body.heroHeadline, 140);
  if (body.heroSubtitle !== undefined) cfg.heroSubtitle = cleanString(body.heroSubtitle, 360);
  if (body.heroPrimaryCta) cfg.heroPrimaryCta = cleanString(body.heroPrimaryCta, 40);
  if (body.enabledModules && typeof body.enabledModules === 'object') {
    cfg.enabledModules = { ...cfg.enabledModules, ...body.enabledModules };
  }
  if (body.stripeConfig && typeof body.stripeConfig === 'object') {
    cfg.stripeConfig = {
      ...cfg.stripeConfig,
      ...body.stripeConfig,
      listingBoostPrice: Math.max(1, Number(body.stripeConfig.listingBoostPrice ?? cfg.stripeConfig.listingBoostPrice)),
      traderSpotlightPrice: Math.max(
        1,
        Number(body.stripeConfig.traderSpotlightPrice ?? cfg.stripeConfig.traderSpotlightPrice)
      ),
      serviceDepositPrice: Math.max(
        1,
        Number(body.stripeConfig.serviceDepositPrice ?? cfg.stripeConfig.serviceDepositPrice)
      ),
    };
  }
  store.frontendConfig = cfg;
  logAdminAction(req, 'CMS_PUBLISH', `Published frontend CMS update (theme=${cfg.themePreset}, siteName=${cfg.siteName}).`);
  persistStore();
  res.json(cfg);
});

app.patch('/api/admin/plans/:id', requireAdmin, (req, res) => {
  const plan = store.membershipPlans.find((p) => p.id === req.params.id);
  if (!plan) return res.status(404).json({ error: 'Plan not found' });
  const { monthlyPrice, annualPrice, badge, tagline } = req.body || {};
  if (monthlyPrice !== undefined && Number.isFinite(Number(monthlyPrice)) && Number(monthlyPrice) >= 0) {
    plan.monthlyPrice = Math.round(Number(monthlyPrice) * 100) / 100;
  }
  if (annualPrice !== undefined && Number.isFinite(Number(annualPrice)) && Number(annualPrice) >= 0) {
    plan.annualPrice = Math.round(Number(annualPrice) * 100) / 100;
  }
  if (badge !== undefined) plan.badge = cleanString(badge, 50);
  if (tagline !== undefined) plan.tagline = cleanString(tagline, 180);
  logAdminAction(req, 'PLAN_UPDATE', `Updated ${plan.name} pricing (£${plan.monthlyPrice}/mo, £${plan.annualPrice}/yr).`);
  persistStore();
  res.json(plan);
});

app.patch('/api/admin/users/:id', requireAdmin, (req, res) => {
  const user = store.users.find((u) => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const { userType, residencyType, membershipTier, suspended } = req.body || {};
  if (userType) {
    user.userType = normalizeUserType(userType, true);
  }
  if (residencyType === 'homeowner' || residencyType === 'tenant') {
    user.residencyType = residencyType;
  }
  if (['free', 'plus', 'family_pro'].includes(membershipTier)) {
    user.membershipTier = membershipTier;
  }
  if (suspended !== undefined && user.id !== req.adminUser?.id) {
    user.suspended = Boolean(suspended);
  }
  logAdminAction(
    req,
    'USER_UPDATE',
    `Updated ${user.email}: role=${user.userType}, tier=${user.membershipTier}, status=${user.suspended ? 'suspended' : 'active'}.`
  );
  persistStore();
  res.json(sanitizeUser(user));
});

app.post('/api/admin/payments/:id/refund', requireAdmin, async (req, res) => {
  const payment = (store.payments || []).find((p) => p.id === req.params.id);
  if (!payment) return res.status(404).json({ error: 'Payment not found' });
  if (payment.status === 'refunded') return res.json(payment);
  const activeStripe = getStripeClient();
  if (activeStripe && payment.paymentIntentId) {
    try {
      await activeStripe.refunds.create({ payment_intent: payment.paymentIntentId });
    } catch (err) {
      return res.status(502).json({ error: err instanceof Error ? err.message : 'Stripe refund failed' });
    }
  }
  payment.status = 'refunded';
  payment.refundedAt = new Date().toISOString();
  logAdminAction(req, 'STRIPE_REFUND', `Refunded £${payment.amount} for ${payment.customerEmail} (${payment.itemTitle}).`);
  persistStore();
  res.json(payment);
});

app.patch('/api/admin/services/:id/verify', requireAdmin, (req, res) => {
  const srv = store.services.find((s) => s.id === req.params.id);
  if (!srv) return res.status(404).json({ error: 'Local trader service not found.' });
  const { warrantyPartner, featured, acceptingJobs } = req.body || {};
  if (warrantyPartner !== undefined) srv.warrantyPartner = Boolean(warrantyPartner);
  if (featured !== undefined) srv.featured = Boolean(featured);
  if (acceptingJobs !== undefined) srv.acceptingJobs = Boolean(acceptingJobs);
  logAdminAction(
    req,
    'TRADER_VERIFY',
    `Updated trader "${srv.businessName}": verified=${srv.warrantyPartner}, spotlight=${srv.featured}.`
  );
  persistStore();
  res.json(srv);
});

app.patch('/api/admin/listings/:id/toggle', requireAdmin, (req, res) => {
  const listing = store.listings.find((l) => l.id === req.params.id);
  if (!listing) return res.status(404).json({ error: 'Listing not found.' });
  const { verified, featured } = req.body || {};
  if (verified !== undefined) listing.verified = Boolean(verified);
  if (featured !== undefined) listing.featured = Boolean(featured);
  logAdminAction(
    req,
    'LISTING_TOGGLE',
    `Updated listing "${listing.title}": verified=${listing.verified}, featured=${listing.featured}.`
  );
  persistStore();
  res.json(listing);
});

app.post('/api/admin/broadcast', requireAdmin, (req, res) => {
  const { title, message, category, urgency, updateBanner, sendToUpdates, logWhatsapp } = req.body || {};
  const cleanTitle = cleanString(title, 120);
  const cleanMessage = cleanString(message, 420);
  if (!cleanTitle || !cleanMessage) {
    return res.status(400).json({ error: 'Broadcast headline and message are required.' });
  }
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  let dedicatedPath = '';
  let waLink = '';

  if (sendToUpdates !== false) {
    const slug = makeUniqueSlug(store.latestUpdates, cleanTitle, 'broadcast');
    const item = {
      id: makeId('upd'),
      slug,
      title: cleanTitle,
      category: cleanString(category || 'Platform & UK Alert', 40),
      urgency: ['action_needed', 'new_rule', 'money_saver'].includes(urgency) ? urgency : 'action_needed',
      effectiveDate: new Date().toISOString().slice(0, 10),
      source: 'Home365AI Admin Broadcast',
      summary: cleanMessage,
      whatToDo: 'Check your Home Hub and Govt. Benefits & Rights tab for full details.',
      read: false,
    };
    store.latestUpdates.unshift(item);
    dedicatedPath = `/updates/${slug}`;
  }

  if (updateBanner) {
    store.frontendConfig.announcementEnabled = true;
    store.frontendConfig.announcementText = `${cleanTitle}: ${cleanMessage}`.slice(0, 220);
    store.frontendConfig.announcementCtaLabel = 'View Update';
    store.frontendConfig.announcementCtaTab = 'benefits';
  }

  if (logWhatsapp) {
    const waText = `[Home365AI Alert] ${cleanTitle}\n\n${cleanMessage}\n\nRead more: ${baseUrl}${dedicatedPath || '/'}`;
    waLink = buildWaLink('', waText);
    store.whatsappMessages.unshift({
      id: makeId('wmsg'),
      contactName: 'All Neighbourhood Broadcast',
      phone: store.profile.whatsappNumber,
      category: 'Admin Broadcast',
      body: waText,
      direction: 'outbound',
      status: 'delivered',
      channel: 'Admin Multi-Channel Broadcast',
      sentAt: new Date().toISOString(),
      waLink,
    });
  }

  logAdminAction(
    req,
    'ADMIN_BROADCAST',
    `Broadcast "${cleanTitle}" (updates=${sendToUpdates !== false}, banner=${Boolean(updateBanner)}, whatsapp=${Boolean(logWhatsapp)}).`
  );
  persistStore();
  res.status(201).json({
    ok: true,
    dedicatedPath,
    waLink,
    sitemapSummary: getSitemapSummary(baseUrl),
  });
});

function csvEscape(val) {
  const s = String(val ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

app.get('/api/admin/export/backup', requireAdmin, (req, res) => {
  const { users, ...rest } = store;
  const sanitizedBackup = {
    exportedAt: new Date().toISOString(),
    exportedBy: req.adminUser?.email,
    users: users.map(sanitizeUser),
    ...rest,
  };
  logAdminAction(req, 'EXPORT_BACKUP', 'Downloaded sanitized full platform JSON backup.');
  persistStore();
  const dateStr = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Disposition', `attachment; filename="home365ai-backup-${dateStr}.json"`);
  res.type('application/json').send(JSON.stringify(sanitizedBackup, null, 2));
});

app.get('/api/admin/export/users.csv', requireAdmin, (req, res) => {
  const headers = ['id', 'name', 'email', 'role', 'residency', 'postcode', 'town', 'tier', 'status', 'created_at'];
  const rows = store.users.map((u) =>
    [
      u.id,
      u.name,
      u.email,
      u.userType,
      u.residencyType,
      u.postcode,
      u.town,
      u.membershipTier,
      u.suspended ? 'suspended' : 'active',
      u.createdAt,
    ]
      .map(csvEscape)
      .join(',')
  );
  logAdminAction(req, 'EXPORT_USERS_CSV', `Exported ${store.users.length} registered accounts as CSV.`);
  persistStore();
  res.setHeader('Content-Disposition', `attachment; filename="home365ai-users-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.type('text/csv').send([headers.join(','), ...rows].join('\n'));
});

app.get('/api/admin/export/payments.csv', requireAdmin, (req, res) => {
  const headers = ['id', 'date', 'customer', 'email', 'role', 'type', 'item', 'amount_gbp', 'status', 'gateway', 'session_id'];
  const rows = (store.payments || []).map((p) =>
    [
      p.id,
      p.createdAt,
      p.customerName,
      p.customerEmail,
      p.userType,
      p.paymentType,
      p.itemTitle,
      Number(p.amount || 0).toFixed(2),
      p.status,
      p.gatewayMode,
      p.sessionId,
    ]
      .map(csvEscape)
      .join(',')
  );
  logAdminAction(req, 'EXPORT_PAYMENTS_CSV', `Exported ${(store.payments || []).length} Stripe transactions as CSV.`);
  persistStore();
  res.setHeader('Content-Disposition', `attachment; filename="home365ai-payments-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.type('text/csv').send([headers.join(','), ...rows].join('\n'));
});

app.delete('/api/admin/content/:collection/:id', requireAdmin, (req, res) => {
  const allowed = {
    listings: 'listings',
    services: 'services',
    deals: 'deals',
    contentGuides: 'contentGuides',
    latestUpdates: 'latestUpdates',
    securityAlerts: 'securityAlerts',
    discussions: 'discussions',
    events: 'events',
    travelIdeas: 'travelIdeas',
  };
  const key = allowed[req.params.collection];
  if (!key || !Array.isArray(store[key])) {
    return res.status(400).json({ error: 'Unsupported moderation collection.' });
  }
  const idx = store[key].findIndex((item) => item.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Item not found.' });
  const [removed] = store[key].splice(idx, 1);
  logAdminAction(
    req,
    'CONTENT_MODERATE',
    `Removed "${removed?.title || removed?.businessName || req.params.id}" from ${key}.`
  );
  persistStore();
  res.json({ ok: true });
});

// Serve built frontend static assets
if (fs.existsSync(DIST_DIR)) {
  app.use('/images', express.static(path.join(DIST_DIR, 'images'), { maxAge: '1d' }));
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(PORT, HOST, () => {
  console.log(`Home365AI portal listening at http://localhost:${PORT}`);
});
