import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createDefaultSavingAreas, createInitialSeedData } from './data/seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'home365.json');
const DIST_DIR = path.join(__dirname, 'dist');

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const initial = createInitialSeedData();
    fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    let dirty = false;
    if (!parsed.profile?.residencyType) {
      parsed.profile = { ...(parsed.profile || {}), residencyType: 'homeowner' };
      dirty = true;
    }
    if (!Array.isArray(parsed.savingAreas) || parsed.savingAreas.length === 0) {
      parsed.savingAreas = createDefaultSavingAreas();
      dirty = true;
    }
    if (dirty) {
      fs.writeFileSync(DATA_FILE, JSON.stringify(parsed, null, 2), 'utf8');
    }
    return parsed;
  } catch {
    const initial = createInitialSeedData();
    fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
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

const app = express();
app.use(express.json({ limit: '2mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'home365ai',
    whatsappCloudConfigured: Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID),
  });
});

// Bootstrap entire portal state
app.get('/api/bootstrap', (_req, res) => {
  res.json({
    ...store,
    whatsappConfig: {
      cloudApiConfigured: Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID),
      mode: process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID ? 'WhatsApp Business Cloud API' : 'Direct Click-to-Chat (wa.me) + Local Dispatch Log',
    },
  });
});

// Update household profile
app.patch('/api/profile', (req, res) => {
  const { householdName, memberName, residencyType, postcode, town, whatsappNumber } = req.body || {};
  if (householdName) store.profile.householdName = cleanString(householdName, 80);
  if (memberName) store.profile.memberName = cleanString(memberName, 60);
  if (residencyType === 'homeowner' || residencyType === 'tenant') {
    store.profile.residencyType = residencyType;
  }
  if (postcode) store.profile.postcode = cleanString(postcode, 16);
  if (town) store.profile.town = cleanString(town, 60);
  if (whatsappNumber) store.profile.whatsappNumber = cleanString(whatsappNumber, 24);
  persistStore();
  res.json(store.profile);
});

// --- HOME BILLS & SAVINGS ---
app.post('/api/bills', (req, res) => {
  const { provider, category, monthlyAmount, dueDate, status, contractEnds, autoPay, potentialSavingYearly, notes } = req.body || {};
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
  const { title, audience, category, difficulty, ukSchemeNote, summary, actionLabel, estimatedYearlySaving } = req.body || {};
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
    type: listingType,
    transaction: transaction === 'rent' ? 'rent' : 'sale',
    title: cleanTitle,
    price: Math.round(numericPrice),
    location: cleanString(location || store.profile.town, 60),
    sellerName: cleanString(sellerName || store.profile.memberName, 60),
    sellerWhatsapp: cleanString(sellerWhatsapp || store.profile.whatsappNumber, 24),
    image: defaultImage,
    postedAt: new Date().toISOString().slice(0, 10),
    saved: false,
    verified: true,
    description: cleanString(description || 'Well-maintained listing posted directly by a verified Home365AI household.', 500),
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
  const { businessName, providerName, category, startingPrice, coverage, accreditation, whatsapp, summary } = req.body || {};
  const cleanBusiness = cleanString(businessName, 80);
  if (!cleanBusiness) return res.status(400).json({ error: 'Business name is required.' });
  const price = Math.max(15, Math.round(Number(startingPrice) || 60));
  const service = {
    id: makeId('srv'),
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
    image: '/images/service-plumber.jpg',
    summary: cleanString(summary || 'Trusted local home specialist serving families across the neighbourhood.', 300),
    reviews: [],
  };
  store.services.unshift(service);
  persistStore();
  res.status(201).json(service);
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

  // Optional live Meta WhatsApp Business Cloud API dispatch if env credentials are configured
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

// --- HOME & CHILD MANAGEMENT + EVENTS ---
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
    emergencyContact: cleanString(emergencyContact || `${store.profile.memberName} (${store.profile.whatsappNumber})`, 90),
    rewardStars: 0,
    clubs: club ? [{ day: 'Wednesday', time: '16:00', activity: cleanString(club, 80) }] : [],
  };
  store.children.push(child);
  persistStore();
  res.status(201).json(child);
});

app.post('/api/children/:id/clubs', (req, res) => {
  const child = store.children.find((c) => c.id === req.params.id);
  if (!child) return res.status(404).json({ error: 'Child profile not found' });
  const { day, time, activity } = req.body || {};
  const cleanActivity = cleanString(activity, 90);
  if (!cleanActivity) return res.status(400).json({ error: 'Activity name is required.' });
  child.clubs.push({
    day: cleanString(day || 'Thursday', 20),
    time: cleanString(time || '16:00', 20),
    activity: cleanActivity,
  });
  persistStore();
  res.status(201).json(child);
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
    stars: Math.max(0, Math.min(10, Number(stars) || 0)),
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

// Serve built frontend static assets
if (fs.existsSync(DIST_DIR)) {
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
