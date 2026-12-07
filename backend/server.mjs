import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import mysql from 'mysql2/promise';
import { getBearerToken, hashPassword, tokenDigest, verifyPassword } from './auth-utils.mjs';

const backendDir = path.dirname(fileURLToPath(import.meta.url));
const appFile = path.resolve(backendDir, '..', 'index.html');
try { process.loadEnvFile(path.join(backendDir, '.env')); } catch {}

const port = Number(process.env.PORT || 3210);
const host = process.env.HOST || '127.0.0.1';
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME,
  ssl: process.env.DB_SSL === 'true' ? {
    rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
    ...(process.env.DB_SSL_CA ? { ca: process.env.DB_SSL_CA } : {})
  } : undefined,
  allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true',
  waitForConnections: true,
  connectionLimit: Math.max(1, Number(process.env.DB_POOL_SIZE || 6)),
  decimalNumbers: true
});

let schemaReady = false;
let schemaPromise;
const demoMarketProducts = [
  { id: 'demo-market-water-bottle', title: 'Stainless Steel Water Bottle', category: 'Home & Kitchen', description: 'Sample listing for demonstrating VAYRO browsing and order tracking. Not a real item for sale.', price: 4500, location: 'Akwa Ibom' },
  { id: 'demo-market-backpack', title: 'Everyday Backpack', category: 'Fashion & Accessories', description: 'Sample listing for demonstrating VAYRO browsing and order tracking. Not a real item for sale.', price: 15000, location: 'Akwa Ibom' },
  { id: 'demo-market-earbuds', title: 'Wireless Earbuds', category: 'Electronics', description: 'Sample listing for demonstrating VAYRO browsing and order tracking. Not a real item for sale.', price: 18000, location: 'Akwa Ibom' },
  { id: 'demo-market-tote-bag', title: 'Ankara Tote Bag', category: 'Fashion & Accessories', description: 'Sample listing for demonstrating VAYRO browsing and order tracking. Not a real item for sale.', price: 6500, location: 'Akwa Ibom' }
];
const demoOpportunities = [
  { id: 'demo-job-customer-support', title: 'Customer Support Assistant (Sample)', category: 'Jobs', description: 'Sample VAYRO listing for demonstrating job discovery. This is not a real vacancy; do not submit personal information.', organization: 'VAYRO Demo Organization', location: 'Remote', compensation: 'Sample pay not set', requirements: 'Demonstration listing only; no real application.' },
  { id: 'demo-job-retail-assistant', title: 'Retail Sales Assistant (Sample)', category: 'Jobs', description: 'Sample VAYRO listing for demonstrating job discovery. This is not a real vacancy; do not contact a real employer.', organization: 'VAYRO Demo Store', location: 'Akwa Ibom', compensation: 'Sample pay not set', requirements: 'Demonstration listing only; no real application.' },
  { id: 'demo-job-software-intern', title: 'Software Development Intern (Sample)', category: 'Internships', description: 'Sample VAYRO listing for demonstrating opportunity discovery. This is not a real internship.', organization: 'VAYRO Demo Lab', location: 'Remote', compensation: 'Sample benefits not set', requirements: 'Demonstration listing only; no real application.' }
];
async function ensureDatabase() {
  if (!process.env.DB_HOST || !process.env.DB_USER || !process.env.DB_NAME) {
    throw new Error('Set DB_HOST, DB_USER, and DB_NAME in backend/.env first.');
  }
  if (schemaReady) return;
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await pool.query('SELECT 1');
      const schema = await readFile(path.join(backendDir, 'schema.sql'), 'utf8');
      for (const statement of schema.split(';').map((part) => part.trim()).filter(Boolean)) {
        await pool.query(statement);
      }
      const migrations = [
        ['service_listings', 'seller_user_id', 'VARCHAR(36) NULL'],
        ['service_listings', 'price_max', 'DECIMAL(12,2) NULL'],
        ['service_listings', 'negotiable', 'BOOLEAN NOT NULL DEFAULT FALSE'],
        ['service_bookings', 'service_id', 'VARCHAR(64) NULL'],
        ['service_bookings', 'buyer_user_id', 'VARCHAR(36) NULL'],
        ['service_bookings', 'provider_user_id', 'VARCHAR(36) NULL'],
        ['service_bookings', 'price_min', 'DECIMAL(12,2) NULL'],
        ['service_bookings', 'price_max', 'DECIMAL(12,2) NULL'],
        ['service_bookings', 'price_negotiable', 'BOOLEAN NOT NULL DEFAULT FALSE'],
        ['market_products', 'seller_user_id', 'VARCHAR(36) NULL'],
        ['market_products', 'is_demo', 'BOOLEAN NOT NULL DEFAULT FALSE'],
        ['product_orders', 'buyer_user_id', 'VARCHAR(36) NULL'],
        ['product_orders', 'seller_user_id', 'VARCHAR(36) NULL'],
        ['product_orders', 'is_demo', 'BOOLEAN NOT NULL DEFAULT FALSE'],
        ['payment_transactions', 'refund_id', 'VARCHAR(64) NULL'],
        ['payment_transactions', 'refund_status', 'VARCHAR(24) NULL'],
        ['opportunities', 'is_demo', 'BOOLEAN NOT NULL DEFAULT FALSE'],
        ['opportunities', 'compensation', 'VARCHAR(120) NULL'],
        ['opportunities', 'requirements_text', 'TEXT NULL']
      ];
      for (const [table, column, definition] of migrations) {
        const [columns] = await pool.execute(
          'SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?',
          [table, column]
        );
        if (!columns.length) await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
      }
      if (process.env.NODE_ENV !== 'production' && process.env.VAYRO_SEED_DEMO_DATA !== 'false') {
        for (const product of demoMarketProducts) {
          await pool.execute(
            'INSERT IGNORE INTO market_products (id,title,category,description,price,location,seller_name,is_demo) VALUES (?,?,?,?,?,?,?,TRUE)',
            [product.id, product.title, product.category, product.description, product.price, product.location, 'VAYRO Demo Shop']
          );
        }
        for (const opportunity of demoOpportunities) {
          await pool.execute(
            'INSERT IGNORE INTO opportunities (id,title,category,description,organization,location,compensation,requirements_text,is_demo) VALUES (?,?,?,?,?,?,?,?,TRUE)',
            [opportunity.id, opportunity.title, opportunity.category, opportunity.description, opportunity.organization, opportunity.location, opportunity.compensation, opportunity.requirements]
          );
        }
      }
      schemaReady = true;
    })();
  }
  await schemaPromise;
}

function sendJson(response, status, data) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(data));
}
function sendError(response, status, message) { sendJson(response, status, { error: message }); }
async function readJson(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 1024 * 1024) throw Object.assign(new Error('Request body is too large.'), { status: 413 });
    chunks.push(chunk);
  }
  if (!size) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw Object.assign(new Error('Send valid JSON.'), { status: 400 }); }
}
async function readRawBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 1024 * 1024) throw Object.assign(new Error('Request body is too large.'), { status: 413 });
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
function cleanText(value, max = 255) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
function cleanPrice(value) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}
function serviceFromRow(row) {
  return { id: row.id, title: row.title, category: row.category, description: row.description,
    price: row.price, priceMax: row.price_max, negotiable: Boolean(row.negotiable),
    location: row.location, availability: row.availability, sellerName: row.seller_name,
    sellerUserId: row.seller_user_id || null, createdAt: row.created_at };
}
function bookingFromRow(row) {
  return { id: row.id, title: row.title, provider: row.provider, price: row.price, date: row.requested_date,
    priceMin: row.price_min ?? row.price, priceMax: row.price_max, priceNegotiable: Boolean(row.price_negotiable),
    time: row.requested_time, availability: row.availability, status: row.status,
    paymentMethod: row.payment_method || '', reviewed: Boolean(row.reviewed), rating: row.rating || '',
    comment: row.comment || '', paymentReference: row.payment_reference || '', paymentStatus: row.payment_status || '',
    refundStatus: row.refund_status || '',
    createdAt: Number(row.created_at_ms), updatedAt: Number(row.updated_at_ms) };
}
function productOrderFromRow(row) {
  return { id: row.id, productId: row.product_id, title: row.product_title, price: row.price,
    paymentMethod: row.payment_method, status: row.status, isDemo: Boolean(row.is_demo),
    reviewed: Boolean(row.reviewed), rating: row.my_rating || null, paymentReference: row.payment_reference || '',
    paymentStatus: row.payment_status || '', refundStatus: row.refund_status || '',
    createdAt: row.created_at };
}
function eventFromRow(row) {
  return { id: row.id, title: row.title, category: row.category, description: row.description,
    venue: row.venue, location: row.location, date: row.event_date, time: row.event_time,
    price: row.price, organizer: row.organizer_name, bookingUrl: row.booking_url || '', createdAt: row.created_at };
}

const bookingTransitions = {
  PENDING: ['CONFIRMED', 'DECLINED', 'CANCELLED'],
  CONFIRMED: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['AWAITING_CUSTOMER_CONFIRMATION'],
  AWAITING_CUSTOMER_CONFIRMATION: ['AWAITING_PAYMENT'],
  AWAITING_PAYMENT: ['PAYMENT_FAILED', 'PAID'],
  PAYMENT_FAILED: ['PAID'],
  PAID: [], CANCELLED: [], DECLINED: []
};
const eventCategories = new Set(['Concerts', 'Main Events', 'Special Matches', 'Christmas Events']);

async function paystackRequest(endpoint, method = 'GET', body) {
  const secret = process.env.PAYSTACK_SECRET_KEY || '';
  if (!secret) throw Object.assign(new Error('Secure payments are not configured yet. Add the Paystack secret key in the private backend/.env file.'), { status: 503 });
  const response = await fetch(`https://api.paystack.co${endpoint}`, {
    method,
    headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.status) {
    throw Object.assign(new Error(result.message || 'The payment provider could not complete the request.'), { status: 502 });
  }
  return result.data;
}

async function createPaystackRefund(reference, payment) {
  const result = await paystackRequest('/refund', 'POST', {
    transaction: reference,
    amount: Math.round(Number(payment.amount) * 100),
    currency: payment.currency,
    customer_note: 'The VAYRO order was cancelled before delivery.',
    merchant_note: 'Refund for cancelled VAYRO order ' + payment.related_id
  });
  await pool.execute('UPDATE payment_transactions SET status=?,refund_id=?,refund_status=? WHERE reference=?',
    ['REFUND_PENDING', result.id ? String(result.id) : null, result.status || 'pending', reference]);
  return 'REFUND_PENDING';
}

async function verifyAndApplyPayment(reference, verified) {
  const [rows] = await pool.execute('SELECT * FROM payment_transactions WHERE reference=?', [reference]);
  if (!rows.length) return { found: false, status: 'NOT_FOUND' };
  const payment = rows[0];
  if (payment.status === 'SUCCESS') return { found: true, status: 'PAID' };
  if (payment.status === 'REFUND_PENDING') return { found: true, status: 'REFUND_PENDING' };
  if (payment.status === 'REFUND_FAILED') return { found: true, status: 'REFUND_FAILED' };
  if (payment.status === 'REFUND_INITIALIZING') return { found: true, status: 'REFUND_PENDING' };
  const expectedMinor = Math.round(Number(payment.amount) * 100);
  if (verified.reference !== reference || verified.currency !== payment.currency || Number(verified.amount) !== expectedMinor) {
    await pool.execute('UPDATE payment_transactions SET status=? WHERE reference=?', ['MISMATCH',reference]);
    return { found: true, status: 'MISMATCH' };
  }
  if (verified.status !== 'success') {
    const status = verified.status === 'abandoned' ? 'ABANDONED' : verified.status === 'failed' ? 'FAILED' : 'PENDING';
    await pool.execute('UPDATE payment_transactions SET status=? WHERE reference=?', [status,reference]);
    return { found: true, status };
  }
  const connection = await pool.getConnection();
  let shouldRefund = false;
  try {
    await connection.beginTransaction();
    const [lockedRows] = await connection.execute('SELECT * FROM payment_transactions WHERE reference=? FOR UPDATE', [reference]);
    if (!lockedRows.length) { await connection.rollback(); return { found: false, status: 'NOT_FOUND' }; }
    const lockedPayment = lockedRows[0];
    if (lockedPayment.status === 'SUCCESS') { await connection.commit(); return { found: true, status: 'PAID' }; }
    if (lockedPayment.status === 'REFUND_PENDING' || lockedPayment.status === 'REFUND_INITIALIZING') {
      await connection.commit(); return { found: true, status: 'REFUND_PENDING' };
    }
    if (lockedPayment.status === 'REFUND_FAILED') { await connection.commit(); return { found: true, status: 'REFUND_FAILED' }; }
    let update;
    if (lockedPayment.related_type === 'PRODUCT_ORDER') {
      [update] = await connection.execute('UPDATE product_orders SET status=? WHERE id=? AND buyer_user_id=? AND status=?',
        ['PAID',lockedPayment.related_id,lockedPayment.user_id,'AWAITING_PAYMENT']);
      if (update.affectedRows !== 1) {
        const [currentOrder] = await connection.execute('SELECT status FROM product_orders WHERE id=?', [lockedPayment.related_id]);
        if (currentOrder[0]?.status === 'PAID') {
          await connection.execute('UPDATE payment_transactions SET status=? WHERE reference=?', ['SUCCESS',reference]);
          await connection.commit(); return { found: true, status: 'PAID' };
        }
        shouldRefund = true;
      }
    } else {
      [update] = await connection.execute('UPDATE service_bookings SET status=?,payment_method=? WHERE id=? AND buyer_user_id=? AND status=?',
        ['PAID','PAYSTACK',lockedPayment.related_id,lockedPayment.user_id,'AWAITING_PAYMENT']);
      if (update.affectedRows !== 1) {
        const [currentBooking] = await connection.execute('SELECT status FROM service_bookings WHERE id=?', [lockedPayment.related_id]);
        if (currentBooking[0]?.status === 'PAID') {
          await connection.execute('UPDATE payment_transactions SET status=? WHERE reference=?', ['SUCCESS',reference]);
          await connection.commit(); return { found: true, status: 'PAID' };
        }
        shouldRefund = true;
      }
    }
    if (!shouldRefund) {
      await connection.execute('UPDATE payment_transactions SET status=? WHERE reference=?', ['SUCCESS',reference]);
      await connection.commit();
      return { found: true, status: 'PAID' };
    }
    await connection.execute('UPDATE payment_transactions SET status=? WHERE reference=?', ['REFUND_INITIALIZING',reference]);
    await connection.commit();
  } catch (error) {
    try { await connection.rollback(); } catch {}
    throw error;
  } finally { connection.release(); }

  try {
    const status = await createPaystackRefund(reference, payment);
    return { found: true, status };
  } catch {
    await pool.execute('UPDATE payment_transactions SET status=?,refund_status=? WHERE reference=? AND status=?',
      ['REFUND_FAILED','failed',reference,'REFUND_INITIALIZING']);
    return { found: true, status: 'REFUND_FAILED' };
  }
}

function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function nextAnnualDate(month, day, now) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let occurrence = new Date(now.getFullYear(), month - 1, day);
  if (occurrence < today) occurrence = new Date(now.getFullYear() + 1, month - 1, day);
  return localDateString(occurrence);
}

function fixedCalendarEvents(now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let nextMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  if (nextMonth < today) nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const entries = [
    { id: 'christmas-eve', title: 'Christmas Eve', category: 'Christmas Events', month: 12, day: 24, description: 'Annual Christmas Eve celebration.' },
    { id: 'christmas-day', title: 'Christmas', category: 'Christmas Events', month: 12, day: 25, description: 'Annual Christmas Day celebration.' },
    { id: 'boxing-day', title: 'Boxing Day', category: 'Christmas Events', month: 12, day: 26, description: 'Annual Boxing Day event.' }
  ];
  const annualEvents = entries.map((event) => {
    const date = nextAnnualDate(event.month, event.day, now);
    return { id: `fixed-${event.id}-${date}`, title: event.title, category: event.category,
      description: event.description, venue: 'To be announced', location: 'To be announced',
      date, time: 'All day', price: null, organizer: 'VAYRO', bookingUrl: '', isFixed: true, recurrence: 'Yearly' };
  });
  return [...annualEvents, {
    id: `fixed-new-month-${localDateString(nextMonth)}`, title: 'New Month', category: 'Main Events',
    description: 'A fixed monthly event to welcome the new month.', venue: 'To be announced', location: 'To be announced',
    date: localDateString(nextMonth), time: 'All day', price: null, organizer: 'VAYRO', bookingUrl: '',
    isFixed: true, recurrence: 'Monthly'
  }];
}

async function route(request, response) {
  const url = new URL(request.url, 'http://127.0.0.1');
  const pathname = url.pathname;
  if (request.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
    const html = await readFile(appFile);
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end(html);
    return;
  }
  if (!pathname.startsWith('/api/')) { sendError(response, 404, 'Page not found.'); return; }
  if (request.method === 'GET' && pathname === '/api/health') {
    try { await ensureDatabase(); sendJson(response, 200, { status: 'connected', database: process.env.DB_NAME }); }
    catch (error) { sendJson(response, 503, { status: 'not_connected', message: error.message }); }
    return;
  }
  try { await ensureDatabase(); }
  catch (error) { sendError(response, 503, error.message); return; }

  if (pathname === '/api/paystack/webhook' && request.method === 'POST') {
    const rawBody = await readRawBody(request);
    const currentTime = Math.floor(Date.now() / 1000);
    let validSignature = false;
    const paystackSignature = request.headers['paystack-signature'];
    if (typeof paystackSignature === 'string' && process.env.PAYSTACK_WEBHOOK_SECRET) {
      const parts = paystackSignature.split(',').map((part) => part.trim());
      const timestampPart = parts.find((part) => part.startsWith('t='));
      const timestamp = Number(timestampPart?.slice(2));
      const signatures = parts.filter((part) => part.startsWith('v1='))
        .map((part) => part.slice(3).split(':').at(-1)).filter((value) => /^[0-9a-f]{128}$/i.test(value));
      if (Number.isFinite(timestamp) && Math.abs(currentTime - timestamp) <= 300 && signatures.length) {
        const expected = createHmac('sha512',process.env.PAYSTACK_WEBHOOK_SECRET).update(`${timestamp}.`).update(rawBody).digest();
        validSignature = signatures.some((signature) => {
          const supplied = Buffer.from(signature,'hex');
          return supplied.length === expected.length && timingSafeEqual(expected,supplied);
        });
      }
    } else if (typeof request.headers['x-paystack-signature'] === 'string' && process.env.PAYSTACK_SECRET_KEY) {
      const signature = request.headers['x-paystack-signature'];
      if (/^[0-9a-f]{128}$/i.test(signature)) {
        const expected = createHmac('sha512',process.env.PAYSTACK_SECRET_KEY).update(rawBody).digest();
        const supplied = Buffer.from(signature,'hex');
        validSignature = supplied.length === expected.length && timingSafeEqual(expected,supplied);
      }
    }
    if (!validSignature) { sendError(response, 401, 'Webhook signature is invalid.'); return; }
    let webhook;
    try { webhook = JSON.parse(rawBody.toString('utf8')); }
    catch { sendError(response, 400, 'Webhook body must contain valid JSON.'); return; }
    response.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('OK');
    if (webhook.event === 'charge.success' && webhook.data?.reference) {
      const reference = cleanText(webhook.data.reference,100);
      void paystackRequest(`/transaction/verify/${encodeURIComponent(reference)}`)
        .then((verified) => verifyAndApplyPayment(reference,verified)).catch(() => {});
    }
    return;
  }

  if (pathname === '/api/auth/register' && request.method === 'POST') {
    const body = await readJson(request);
    const displayName = cleanText(body.displayName, 120);
    const email = cleanText(body.email, 254).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    const accountType = cleanText(body.accountType, 16).toUpperCase();
    if (!displayName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !['BUYER','SELLER'].includes(accountType)) {
      sendError(response, 400, 'Enter your name, a valid email, and choose Buyer or Seller.'); return;
    }
    if (password.length < 10 || password.length > 128) {
      sendError(response, 400, 'Use a password with at least 10 characters.'); return;
    }
    const [existing] = await pool.execute('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length) { sendError(response, 409, 'An account already uses that email. Log in instead.'); return; }
    const id = randomUUID();
    const { salt, hash } = await hashPassword(password);
    try {
      await pool.execute('INSERT INTO users (id,display_name,email,password_salt,password_hash,account_type) VALUES (?,?,?,?,?,?)',
        [id, displayName, email, salt, hash, accountType]);
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') { sendError(response, 409, 'An account already uses that email. Log in instead.'); return; }
      throw error;
    }
    const token = randomBytes(32).toString('base64url');
    await pool.execute('INSERT INTO auth_sessions (token_hash,user_id,expires_at) VALUES (?,?,DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 30 DAY))',
      [tokenDigest(token), id]);
    sendJson(response, 201, { token, user: { id, displayName, email, accountType } }); return;
  }
  if (pathname === '/api/auth/login' && request.method === 'POST') {
    const body = await readJson(request);
    const email = cleanText(body.email, 254).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    const [rows] = await pool.execute('SELECT * FROM users WHERE email = ? AND is_active = TRUE', [email]);
    const user = rows[0];
    if (!user || !(await verifyPassword(password, user.password_salt, user.password_hash))) {
      sendError(response, 401, 'Email or password is incorrect.'); return;
    }
    const token = randomBytes(32).toString('base64url');
    await pool.execute('INSERT INTO auth_sessions (token_hash,user_id,expires_at) VALUES (?,?,DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 30 DAY))',
      [tokenDigest(token), user.id]);
    sendJson(response, 200, { token, user: { id: user.id, displayName: user.display_name, email: user.email, accountType: user.account_type } }); return;
  }

  const bearerToken = getBearerToken(request);
  const [sessionRows] = bearerToken ? await pool.execute(
    'SELECT u.id,u.display_name,u.email,u.account_type FROM auth_sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>CURRENT_TIMESTAMP AND u.is_active=TRUE',
    [tokenDigest(bearerToken)]
  ) : [[]];
  const currentUser = sessionRows[0] ? {
    id: sessionRows[0].id, displayName: sessionRows[0].display_name,
    email: sessionRows[0].email, accountType: sessionRows[0].account_type
  } : null;
  const requireLogin = () => {
    if (currentUser) return true;
    sendError(response, 401, 'Log in to continue.');
    return false;
  };
  const requireAccountType = (accountType) => {
    if (!requireLogin()) return false;
    if (currentUser.accountType === accountType) return true;
    sendError(response, 403, `Switch to your ${accountType === 'SELLER' ? 'seller' : 'buyer'} profile to do that.`);
    return false;
  };

  if (pathname === '/api/auth/me' && request.method === 'GET') {
    if (!requireLogin()) return;
    sendJson(response, 200, currentUser); return;
  }
  if (pathname === '/api/auth/profile' && request.method === 'PATCH') {
    if (!requireLogin()) return;
    const body = await readJson(request);
    const displayName = cleanText(body.displayName, 120);
    const accountType = cleanText(body.accountType, 16).toUpperCase();
    if (!displayName || !['BUYER','SELLER'].includes(accountType)) {
      sendError(response, 400, 'Add a name and choose Buyer or Seller.'); return;
    }
    await pool.execute('UPDATE users SET display_name=?,account_type=? WHERE id=?', [displayName, accountType, currentUser.id]);
    sendJson(response, 200, { ...currentUser, displayName, accountType }); return;
  }
  if (pathname === '/api/auth/logout' && request.method === 'POST') {
    if (bearerToken) await pool.execute('DELETE FROM auth_sessions WHERE token_hash=?', [tokenDigest(bearerToken)]);
    sendJson(response, 200, { loggedOut: true }); return;
  }

  if (pathname === '/api/payments/initialize' && request.method === 'POST') {
    if (!requireAccountType('BUYER')) return;
    const body = await readJson(request);
    const relatedType = cleanText(body.relatedType, 30).toUpperCase();
    const relatedId = cleanText(body.relatedId, 64);
    const channel = cleanText(body.channel, 30).toLowerCase();
    if (!['SERVICE_BOOKING','PRODUCT_ORDER'].includes(relatedType) || !relatedId || !['card','bank_transfer'].includes(channel)) {
      sendError(response, 400, 'Choose a valid booking or order, and select card or bank transfer.'); return;
    }
    let amount = null;
    if (relatedType === 'PRODUCT_ORDER') {
      const [rows] = await pool.execute('SELECT price,status,buyer_user_id,is_demo,payment_method FROM product_orders WHERE id=?', [relatedId]);
      if (!rows.length || rows[0].buyer_user_id !== currentUser.id) { sendError(response, 404, 'Order not found.'); return; }
      if (rows[0].is_demo || rows[0].status !== 'AWAITING_PAYMENT' || rows[0].payment_method === 'PAY_ON_DELIVERY') {
        sendError(response, 409, 'This order is not ready for an online payment.'); return;
      }
      amount = Number(rows[0].price);
    } else {
      const [rows] = await pool.execute('SELECT price,status,buyer_user_id FROM service_bookings WHERE id=?', [relatedId]);
      if (!rows.length || rows[0].buyer_user_id !== currentUser.id) { sendError(response, 404, 'Booking not found.'); return; }
      if (rows[0].status !== 'AWAITING_PAYMENT') { sendError(response, 409, 'Payment is available after the work is completed and confirmed.'); return; }
      amount = Number(rows[0].price);
    }
    if (!Number.isFinite(amount) || amount <= 0) { sendError(response, 400, 'The payment amount is invalid.'); return; }
    try {
      const [existing] = await pool.execute(`SELECT reference,authorization_url,status FROM payment_transactions
        WHERE user_id=? AND related_type=? AND related_id=? AND status='PENDING' ORDER BY created_at DESC LIMIT 1`,
      [currentUser.id,relatedType,relatedId]);
      if (existing.length && existing[0].authorization_url) {
        sendJson(response, 200, { reference: existing[0].reference, authorizationUrl: existing[0].authorization_url,
          testMode: (process.env.PAYSTACK_SECRET_KEY || '').startsWith('sk_test_') });
        return;
      }
      const reference = `VAYRO${Date.now()}${randomBytes(8).toString('hex')}`;
      await pool.execute('INSERT INTO payment_transactions (id,reference,user_id,related_type,related_id,amount,currency,status) VALUES (?,?,?,?,?,?,?,?)',
        [randomUUID(),reference,currentUser.id,relatedType,relatedId,amount,'NGN','INITIALIZING']);
      let initialized;
      try {
        initialized = await paystackRequest('/transaction/initialize','POST',{
          email: currentUser.email, amount: String(Math.round(amount * 100)), currency: 'NGN', reference, channels: [channel]
        });
      } catch (error) {
        await pool.execute('UPDATE payment_transactions SET status=? WHERE reference=?', ['FAILED',reference]);
        throw error;
      }
      await pool.execute('UPDATE payment_transactions SET status=?,authorization_url=? WHERE reference=?', ['PENDING',initialized.authorization_url,reference]);
      sendJson(response, 201, { reference, authorizationUrl: initialized.authorization_url,
        testMode: (process.env.PAYSTACK_SECRET_KEY || '').startsWith('sk_test_') });
    } catch (error) {
      sendError(response, error.status || 502, error.message || 'Payment setup failed.');
    }
    return;
  }
  if (pathname === '/api/payments/verify' && request.method === 'POST') {
    if (!requireLogin()) return;
    const body = await readJson(request);
    const reference = cleanText(body.reference, 100);
    const [rows] = await pool.execute('SELECT reference,status FROM payment_transactions WHERE reference=? AND user_id=?', [reference,currentUser.id]);
    if (!rows.length) { sendError(response, 404, 'Payment reference not found.'); return; }
    if (rows[0].status === 'SUCCESS') { sendJson(response, 200, { reference, status: 'PAID' }); return; }
    if (rows[0].status === 'REFUND_PENDING' || rows[0].status === 'REFUND_INITIALIZING') { sendJson(response, 200, { reference, status: 'REFUND_PENDING' }); return; }
    if (rows[0].status === 'REFUND_FAILED') { sendJson(response, 200, { reference, status: 'REFUND_FAILED' }); return; }
    try {
      const verified = await paystackRequest(`/transaction/verify/${encodeURIComponent(reference)}`);
      const result = await verifyAndApplyPayment(reference, verified);
      sendJson(response, 200, { reference, status: result.status });
    } catch (error) {
      sendError(response, error.status || 502, error.message || 'Payment verification failed.');
    }
    return;
  }

  if (pathname === '/api/services' && request.method === 'GET') {
    const [rows] = await pool.execute('SELECT * FROM service_listings WHERE status = ? ORDER BY created_at DESC', ['ACTIVE']);
    sendJson(response, 200, rows.map(serviceFromRow)); return;
  }
  if (pathname === '/api/services' && request.method === 'POST') {
    if (!requireAccountType('SELLER')) return;
    const body = await readJson(request);
    const title = cleanText(body.title, 120), category = cleanText(body.category, 80);
    const description = cleanText(body.description, 1500), price = cleanPrice(body.price);
    const priceMax = body.priceMax === undefined || body.priceMax === null || body.priceMax === '' ? null : cleanPrice(body.priceMax);
    const negotiable = body.negotiable === true;
    const location = cleanText(body.location, 160), availability = cleanText(body.availability, 255);
    if (!title || !category || !description || price === null || price <= 0 || !location || !availability) {
      sendError(response, 400, 'Add a title, category, description, fixed price, location, and availability.'); return;
    }
    if (negotiable && (priceMax === null || priceMax < price)) {
      sendError(response, 400, 'For a negotiable service, add a maximum price that is at least the starting price.'); return;
    }
    const service = { id: randomUUID(), title, category, description, price, priceMax: negotiable ? priceMax : null,
      negotiable, location, availability, sellerName: currentUser.displayName, sellerUserId: currentUser.id };
    await pool.execute('INSERT INTO service_listings (id,title,category,description,price,price_max,negotiable,location,availability,seller_name,seller_user_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      [service.id, service.title, service.category, service.description, service.price, service.priceMax, service.negotiable, service.location, service.availability, service.sellerName, currentUser.id]);
    sendJson(response, 201, service); return;
  }
  if (pathname === '/api/bookings' && request.method === 'GET') {
    if (!requireLogin()) return;
    const [rows] = await pool.execute(`SELECT b.*, UNIX_TIMESTAMP(b.created_at) * 1000 AS created_at_ms, UNIX_TIMESTAMP(b.updated_at) * 1000 AS updated_at_ms,
      (SELECT p.reference FROM payment_transactions p WHERE p.related_type='SERVICE_BOOKING' AND p.related_id=b.id ORDER BY p.created_at DESC LIMIT 1) AS payment_reference,
      (SELECT p.status FROM payment_transactions p WHERE p.related_type='SERVICE_BOOKING' AND p.related_id=b.id ORDER BY p.created_at DESC LIMIT 1) AS payment_status,
      (SELECT p.refund_status FROM payment_transactions p WHERE p.related_type='SERVICE_BOOKING' AND p.related_id=b.id ORDER BY p.created_at DESC LIMIT 1) AS refund_status
      FROM service_bookings b WHERE b.buyer_user_id=? OR b.provider_user_id=? ORDER BY b.created_at DESC`, [currentUser.id, currentUser.id]);
    sendJson(response, 200, rows.map(bookingFromRow)); return;
  }
  if (pathname === '/api/bookings' && request.method === 'POST') {
    if (!requireAccountType('BUYER')) return;
    const body = await readJson(request);
    const serviceId = cleanText(body.serviceId, 64), date = cleanText(body.date, 16), time = cleanText(body.time, 16);
    if (!serviceId || !date || !time) { sendError(response, 400, 'Choose a service and enter a preferred date and time.'); return; }
    const [serviceRows] = await pool.execute('SELECT id,title,price,price_max,negotiable,availability,seller_name,seller_user_id FROM service_listings WHERE id=? AND status=?', [serviceId, 'ACTIVE']);
    if (!serviceRows.length) { sendError(response, 404, 'That service is no longer available.'); return; }
    const service = serviceRows[0];
    if (service.seller_user_id && service.seller_user_id === currentUser.id) { sendError(response, 400, 'You cannot book your own service listing.'); return; }
    const booking = { id: randomUUID(), title: service.title, provider: service.seller_name, price: service.price,
      priceMin: service.price, priceMax: service.price_max, priceNegotiable: Boolean(service.negotiable), date, time,
      availability: service.availability, status: 'PENDING', paymentMethod: '', reviewed: false, rating: '', comment: '' };
    await pool.execute('INSERT INTO service_bookings (id,title,provider,price,price_min,price_max,price_negotiable,requested_date,requested_time,service_id,buyer_user_id,provider_user_id,availability,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      [booking.id, booking.title, booking.provider, booking.price, booking.priceMin, booking.priceMax, booking.priceNegotiable,
        booking.date, booking.time, service.id, currentUser.id, service.seller_user_id, booking.availability, booking.status]);
    sendJson(response, 201, booking); return;
  }
  const bookingMatch = pathname.match(/^\/api\/bookings\/([^/]+)$/);
  if (bookingMatch && request.method === 'PATCH') {
    if (!requireLogin()) return;
    const id = decodeURIComponent(bookingMatch[1]);
    const body = await readJson(request);
    const [rows] = await pool.execute('SELECT status,buyer_user_id,provider_user_id,price_min,price_max,price_negotiable,reviewed FROM service_bookings WHERE id = ?', [id]);
    if (!rows.length) { sendError(response, 404, 'Booking not found.'); return; }
    const isBuyer = rows[0].buyer_user_id === currentUser.id;
    const isProvider = rows[0].provider_user_id === currentUser.id;
    if (!isBuyer && !isProvider) { sendError(response, 404, 'Booking not found.'); return; }
    const current = rows[0].status;
    const nextStatus = cleanText(body.status, 48);
    const priceProvided = body.price !== undefined;
    const acceptedPrice = priceProvided ? cleanPrice(body.price) : null;
    if (priceProvided && (!isProvider || nextStatus !== 'CONFIRMED' || current !== 'PENDING')) {
      sendError(response, 403, 'Only the service seller can confirm the agreed price when accepting a booking.'); return;
    }
    if (priceProvided && !rows[0].price_negotiable) {
      sendError(response, 400, 'This service has a fixed price and cannot be changed.'); return;
    }
    if (isProvider && nextStatus === 'CONFIRMED' && current === 'PENDING' && rows[0].price_negotiable) {
      const minPrice = Number(rows[0].price_min);
      const maxPrice = Number(rows[0].price_max);
      if (acceptedPrice === null || acceptedPrice < minPrice || acceptedPrice > maxPrice) {
        sendError(response, 400, `Enter an agreed price between ₦${minPrice.toLocaleString()} and ₦${maxPrice.toLocaleString()}.`); return;
      }
    }
    const providerOnly = ['CONFIRMED','DECLINED','IN_PROGRESS','AWAITING_CUSTOMER_CONFIRMATION'];
    if (nextStatus && ((isBuyer && providerOnly.includes(nextStatus)) || (isProvider && !providerOnly.includes(nextStatus)))) {
      sendError(response, 403, 'That action is not available for this profile.'); return;
    }
    if (nextStatus && nextStatus !== current && !(bookingTransitions[current] || []).includes(nextStatus)) {
      sendError(response, 409, 'That booking status change is not allowed.'); return;
    }
    const hasRating = body.rating !== undefined && body.rating !== null && body.rating !== '';
    const rating = hasRating ? Number(body.rating) : null;
    if (hasRating && (!isBuyer || current !== 'PAID' || !Number.isInteger(rating) || rating < 1 || rating > 5 || rows[0].reviewed)) {
      sendError(response, 403, 'A service rating can be added once by the Buyer after payment.'); return;
    }
    if (body.reviewed !== undefined && !hasRating) { sendError(response, 400, 'Choose a star rating to submit your review.'); return; }
    const reviewed = hasRating ? true : null;
    const comment = body.comment === undefined ? null : cleanText(body.comment, 300);
    await pool.execute(
      'UPDATE service_bookings SET status=COALESCE(?,status), price=COALESCE(?,price), payment_method=COALESCE(?,payment_method), reviewed=COALESCE(?,reviewed), rating=COALESCE(?,rating), comment=COALESCE(?,comment), updated_at=CURRENT_TIMESTAMP WHERE id=?',
      [nextStatus || null, priceProvided ? acceptedPrice : null, body.paymentMethod ? cleanText(body.paymentMethod, 30) : null, reviewed, rating, comment, id]);
    const [updated] = await pool.execute('SELECT *, UNIX_TIMESTAMP(created_at) * 1000 AS created_at_ms, UNIX_TIMESTAMP(updated_at) * 1000 AS updated_at_ms FROM service_bookings WHERE id = ?', [id]);
    sendJson(response, 200, bookingFromRow(updated[0])); return;
  }
  const chatMatch = pathname.match(/^\/api\/conversations\/(service-bookings|product-orders)\/([^/]+)\/messages$/);
  if (chatMatch && ['GET','POST'].includes(request.method)) {
    if (!requireLogin()) return;
    const relatedId = decodeURIComponent(chatMatch[2]);
    const isServiceChat = chatMatch[1] === 'service-bookings';
    const relatedType = isServiceChat ? 'SERVICE_BOOKING' : 'PRODUCT_ORDER';
    const [rows] = isServiceChat
      ? await pool.execute('SELECT status,buyer_user_id,provider_user_id FROM service_bookings WHERE id=?', [relatedId])
      : await pool.execute('SELECT status,buyer_user_id,seller_user_id,is_demo FROM product_orders WHERE id=?', [relatedId]);
    if (!rows.length) { sendError(response, 404, 'Request not found.'); return; }
    const record = rows[0];
    const otherPartyId = isServiceChat ? record.provider_user_id : record.seller_user_id;
    if (record.buyer_user_id !== currentUser.id && otherPartyId !== currentUser.id) { sendError(response, 404, 'Request not found.'); return; }
    const chatStatuses = isServiceChat
      ? ['CONFIRMED','IN_PROGRESS','AWAITING_CUSTOMER_CONFIRMATION','AWAITING_PAYMENT','PAYMENT_FAILED','PAID']
      : ['AWAITING_PAYMENT','PAY_ON_DELIVERY','PAID','IN_TRANSIT','DELIVERED'];
    if (record.is_demo || !chatStatuses.includes(record.status)) { sendError(response, 409, 'Messaging opens after the Seller accepts the request.'); return; }
    if (request.method === 'GET') {
      const [messages] = await pool.execute(`SELECT m.id,m.sender_user_id,m.message,m.created_at,u.display_name AS sender_name
        FROM chat_messages m JOIN users u ON u.id=m.sender_user_id
        WHERE m.related_type=? AND m.related_id=? ORDER BY m.created_at ASC`, [relatedType,relatedId]);
      sendJson(response, 200, messages.map((item) => ({ id: item.id, senderUserId: item.sender_user_id,
        senderName: item.sender_name, message: item.message, createdAt: item.created_at })));
      return;
    }
    const body = await readJson(request);
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (!message || message.length > 2000) { sendError(response, 400, 'Enter a message under 2,000 characters.'); return; }
    const id = randomUUID();
    await pool.execute('INSERT INTO chat_messages (id,related_type,related_id,sender_user_id,message) VALUES (?,?,?,?,?)',
      [id,relatedType,relatedId,currentUser.id,message]);
    sendJson(response, 201, { id, senderUserId: currentUser.id, senderName: currentUser.displayName, message, createdAt: new Date().toISOString() });
    return;
  }
  if (pathname === '/api/events' && request.method === 'GET') {
    const category = cleanText(url.searchParams.get('category'), 80);
    const [rows] = await pool.execute('SELECT * FROM events WHERE status = ? ORDER BY event_date,event_time', ['PUBLISHED']);
    const events = [...rows.map(eventFromRow), ...fixedCalendarEvents()]
      .filter((event) => !eventCategories.has(category) || event.category === category)
      .sort((first, second) => first.date.localeCompare(second.date) || first.time.localeCompare(second.time));
    sendJson(response, 200, events); return;
  }
  if (pathname === '/api/events' && request.method === 'POST') {
    if (!requireAccountType('SELLER')) return;
    const body = await readJson(request);
    const title = cleanText(body.title, 150), category = cleanText(body.category, 80);
    const description = cleanText(body.description, 2000), venue = cleanText(body.venue, 180);
    const location = cleanText(body.location, 160), date = cleanText(body.date, 16), time = cleanText(body.time, 16);
    const price = body.price === '' || body.price === null || body.price === undefined ? null : cleanPrice(body.price);
    const bookingUrl = cleanText(body.bookingUrl, 500);
    if (!title || !eventCategories.has(category) || !description || !venue || !location || !date || !time || (price !== null && price <= 0)) {
      sendError(response, 400, 'Add an event title, category, description, venue, location, date, and time.'); return;
    }
    if (bookingUrl && !/^https:\/\//i.test(bookingUrl)) { sendError(response, 400, 'Partner booking links must start with https://.'); return; }
    const event = { id: randomUUID(), title, category, description, venue, location, date, time, price,
      organizer: currentUser.displayName, bookingUrl };
    await pool.execute('INSERT INTO events (id,title,category,description,venue,location,event_date,event_time,price,organizer_name,booking_url) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      [event.id,event.title,event.category,event.description,event.venue,event.location,event.date,event.time,event.price,event.organizer,event.bookingUrl || null]);
    sendJson(response, 201, event); return;
  }
  if (pathname === '/api/products' && request.method === 'GET') {
    const [rows] = await pool.execute(`SELECT p.*, AVG(r.rating) AS average_rating, COUNT(r.id) AS review_count
      FROM market_products p LEFT JOIN product_reviews r ON r.product_id=p.id
      WHERE p.status=? GROUP BY p.id ORDER BY p.created_at DESC`, ['ACTIVE']);
    sendJson(response, 200, rows.map((row) => ({ id: row.id, title: row.title, category: row.category, description: row.description,
      price: row.price, location: row.location, sellerName: row.seller_name, isDemo: Boolean(row.is_demo),
      averageRating: Number(row.average_rating || 0), reviewCount: Number(row.review_count || 0), createdAt: row.created_at }))); return;
  }
  if (pathname === '/api/products' && request.method === 'POST') {
    if (!requireAccountType('SELLER')) return;
    const body = await readJson(request);
    const title = cleanText(body.title, 150), category = cleanText(body.category, 100);
    const description = cleanText(body.description, 2000), location = cleanText(body.location, 160);
    const price = cleanPrice(body.price);
    if (!title || !category || !description || !location || price === null || price <= 0) {
      sendError(response, 400, 'Add a product name, category, description, price, and location.'); return;
    }
    const product = { id: randomUUID(), title, category, description, price, location, sellerName: currentUser.displayName };
    await pool.execute('INSERT INTO market_products (id,title,category,description,price,location,seller_name,seller_user_id) VALUES (?,?,?,?,?,?,?,?)',
      [product.id,product.title,product.category,product.description,product.price,product.location,product.sellerName,currentUser.id]);
    sendJson(response, 201, product); return;
  }
  if (pathname === '/api/product-orders' && request.method === 'POST') {
    if (!requireAccountType('BUYER')) return;
    const body = await readJson(request);
    const productId = cleanText(body.productId, 64);
    const paymentMethod = cleanText(body.paymentMethod, 30).toUpperCase().replace(/ /g, '_');
    if (!['CARD','BANK_TRANSFER','PAY_ON_DELIVERY'].includes(paymentMethod)) {
      sendError(response, 400, 'Choose card, bank transfer, or pay on delivery.'); return;
    }
    const [rows] = await pool.execute('SELECT id,title,price,seller_user_id,is_demo FROM market_products WHERE id = ? AND status = ?', [productId,'ACTIVE']);
    if (!rows.length) { sendError(response, 404, 'That product is no longer available.'); return; }
    if (rows[0].seller_user_id && rows[0].seller_user_id === currentUser.id) { sendError(response, 400, 'You cannot order your own product listing.'); return; }
    const isDemo = Boolean(rows[0].is_demo);
    const status = isDemo ? 'DEMO_ONLY' : 'PENDING_SELLER';
    const order = { id: randomUUID(), productId: rows[0].id, title: rows[0].title, price: rows[0].price, paymentMethod, status, isDemo };
    await pool.execute('INSERT INTO product_orders (id,product_id,product_title,price,payment_method,status,buyer_user_id,seller_user_id,is_demo) VALUES (?,?,?,?,?,?,?,?,?)',
      [order.id,order.productId,order.title,order.price,order.paymentMethod,order.status,currentUser.id,rows[0].seller_user_id,order.isDemo]);
    sendJson(response, 201, order); return;
  }
  if (pathname === '/api/product-orders' && request.method === 'GET') {
    if (!requireLogin()) return;
    const [rows] = await pool.execute(`SELECT o.*,
      EXISTS(SELECT 1 FROM product_reviews r WHERE r.order_id=o.id AND r.buyer_user_id=?) AS reviewed,
      (SELECT r.rating FROM product_reviews r WHERE r.order_id=o.id AND r.buyer_user_id=? LIMIT 1) AS my_rating,
      (SELECT p.reference FROM payment_transactions p WHERE p.related_type='PRODUCT_ORDER' AND p.related_id=o.id ORDER BY p.created_at DESC LIMIT 1) AS payment_reference,
      (SELECT p.status FROM payment_transactions p WHERE p.related_type='PRODUCT_ORDER' AND p.related_id=o.id ORDER BY p.created_at DESC LIMIT 1) AS payment_status,
      (SELECT p.refund_status FROM payment_transactions p WHERE p.related_type='PRODUCT_ORDER' AND p.related_id=o.id ORDER BY p.created_at DESC LIMIT 1) AS refund_status
      FROM product_orders o WHERE o.buyer_user_id=? OR o.seller_user_id=? ORDER BY o.created_at DESC`, [currentUser.id,currentUser.id,currentUser.id,currentUser.id]);
    sendJson(response, 200, rows.map(productOrderFromRow)); return;
  }
  const productOrderMatch = pathname.match(/^\/api\/product-orders\/([^/]+)$/);
  if (productOrderMatch && request.method === 'PATCH') {
    if (!requireLogin()) return;
    const id = decodeURIComponent(productOrderMatch[1]);
    const body = await readJson(request);
    let nextStatus = cleanText(body.status, 32).toUpperCase();
    const [rows] = await pool.execute('SELECT status,payment_method,buyer_user_id,seller_user_id,is_demo FROM product_orders WHERE id = ?', [id]);
    if (!rows.length) { sendError(response, 404, 'Order not found.'); return; }
    const isBuyer = rows[0].buyer_user_id === currentUser.id;
    const isSeller = rows[0].seller_user_id === currentUser.id;
    if (!isBuyer && !isSeller) { sendError(response, 404, 'Order not found.'); return; }
    const current = rows[0].status;
    if (Boolean(rows[0].is_demo) && !(isBuyer && nextStatus === 'CANCELLED')) { sendError(response, 403, 'Sample orders are for Buyer-side demonstration only.'); return; }
    if (isSeller && nextStatus === 'ACCEPTED' && current === 'PENDING_SELLER') {
      nextStatus = rows[0].payment_method === 'PAY_ON_DELIVERY' ? 'PAY_ON_DELIVERY' : 'AWAITING_PAYMENT';
    }
    const transitions = {
      PENDING_SELLER: ['AWAITING_PAYMENT','PAY_ON_DELIVERY','DECLINED','CANCELLED'],
      DEMO_ONLY: ['CANCELLED'], AWAITING_PAYMENT: ['CANCELLED'], PAY_ON_DELIVERY: ['IN_TRANSIT','CANCELLED'],
      PAID: ['IN_TRANSIT','CANCELLED'], IN_TRANSIT: ['DELIVERED'], DELIVERED: [], CANCELLED: []
    };
    if (nextStatus !== current && ((isBuyer && nextStatus !== 'CANCELLED') || (isSeller && !['AWAITING_PAYMENT','PAY_ON_DELIVERY','DECLINED','IN_TRANSIT','DELIVERED','CANCELLED'].includes(nextStatus)))) {
      sendError(response, 403, 'That action is not available for this profile.'); return;
    }
    if (nextStatus === 'CANCELLED' && ['IN_TRANSIT','DELIVERED'].includes(current)) {
      sendError(response, 409, 'Orders can only be cancelled before they are in transit.'); return;
    }
    if (isBuyer && current === 'PAID' && nextStatus === 'CANCELLED') {
      sendError(response, 403, 'A paid order can only be cancelled by the Seller before it is in transit.'); return;
    }
    if (nextStatus !== current && !(transitions[current] || []).includes(nextStatus)) {
      sendError(response, 409, 'That order status change is not allowed.'); return;
    }
    if (isSeller && current === 'PAID' && nextStatus === 'CANCELLED') {
      const [payments] = await pool.execute(`SELECT * FROM payment_transactions
        WHERE related_type='PRODUCT_ORDER' AND related_id=? AND status IN ('SUCCESS','REFUND_PENDING')
        ORDER BY created_at DESC LIMIT 1`, [id]);
      if (!payments.length) { sendError(response, 409, 'The successful payment record could not be found, so this order cannot be safely cancelled.'); return; }
      if (payments[0].status !== 'REFUND_PENDING') {
        try { await createPaystackRefund(payments[0].reference, payments[0]); }
        catch (error) { sendError(response, error.status || 502, 'The refund could not be started. The order is still active. ' + (error.message || 'Try again later.')); return; }
      }
    }
    await pool.execute('UPDATE product_orders SET status = ? WHERE id = ?', [nextStatus,id]);
    const [updated] = await pool.execute(`SELECT o.*,
      EXISTS(SELECT 1 FROM product_reviews r WHERE r.order_id=o.id AND r.buyer_user_id=?) AS reviewed,
      (SELECT r.rating FROM product_reviews r WHERE r.order_id=o.id AND r.buyer_user_id=? LIMIT 1) AS my_rating,
      (SELECT p.reference FROM payment_transactions p WHERE p.related_type='PRODUCT_ORDER' AND p.related_id=o.id ORDER BY p.created_at DESC LIMIT 1) AS payment_reference,
      (SELECT p.status FROM payment_transactions p WHERE p.related_type='PRODUCT_ORDER' AND p.related_id=o.id ORDER BY p.created_at DESC LIMIT 1) AS payment_status,
      (SELECT p.refund_status FROM payment_transactions p WHERE p.related_type='PRODUCT_ORDER' AND p.related_id=o.id ORDER BY p.created_at DESC LIMIT 1) AS refund_status
      FROM product_orders o WHERE o.id=?`, [currentUser.id,currentUser.id,id]);
    const row = updated[0];
    sendJson(response, 200, productOrderFromRow(row)); return;
  }
  const productReviewMatch = pathname.match(/^\/api\/product-orders\/([^/]+)\/review$/);
  if (productReviewMatch && request.method === 'POST') {
    if (!requireAccountType('BUYER')) return;
    const id = decodeURIComponent(productReviewMatch[1]);
    const body = await readJson(request);
    const rating = Number(body.rating);
    const comment = cleanText(body.comment, 500);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) { sendError(response, 400, 'Choose a rating from one to five stars.'); return; }
    const [orders] = await pool.execute('SELECT id,product_id,seller_user_id,status,is_demo FROM product_orders WHERE id=? AND buyer_user_id=?', [id,currentUser.id]);
    if (!orders.length) { sendError(response, 404, 'Order not found.'); return; }
    if (orders[0].is_demo || orders[0].status !== 'DELIVERED') { sendError(response, 409, 'You can review a real product after the order is delivered.'); return; }
    try {
      await pool.execute('INSERT INTO product_reviews (id,order_id,product_id,buyer_user_id,seller_user_id,rating,comment) VALUES (?,?,?,?,?,?,?)',
        [randomUUID(),id,orders[0].product_id,currentUser.id,orders[0].seller_user_id,rating,comment]);
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') { sendError(response, 409, 'This order has already been reviewed.'); return; }
      throw error;
    }
    sendJson(response, 201, { orderId: id, rating, comment }); return;
  }
  if (pathname === '/api/opportunities' && request.method === 'GET') {
    const [rows] = await pool.execute('SELECT * FROM opportunities WHERE status = ? ORDER BY created_at DESC', ['PUBLISHED']);
    sendJson(response, 200, rows.map((row) => ({ id: row.id, title: row.title, category: row.category, description: row.description,
      organization: row.organization, location: row.location, compensation: row.compensation, requirements: row.requirements_text,
      deadline: row.deadline, applicationUrl: row.application_url,
      isDemo: Boolean(row.is_demo), createdAt: row.created_at }))); return;
  }
  if (pathname === '/api/opportunities' && request.method === 'POST') {
    if (!requireLogin()) return;
    const body = await readJson(request);
    const title = cleanText(body.title, 150), category = cleanText(body.category, 80);
    const description = cleanText(body.description, 2000), organization = cleanText(body.organization, 150);
    const location = cleanText(body.location, 160), deadline = cleanText(body.deadline, 16) || null;
    const compensation = cleanText(body.compensation, 120) || null, requirements = cleanText(body.requirements, 2000) || null;
    const applicationUrl = cleanText(body.applicationUrl, 500);
    if (!title || !['Jobs','Internships','Gigs'].includes(category) || !description || !organization || !location) {
      sendError(response, 400, 'Add a title, choose Jobs, Internships, or Gigs, and enter the organization, location, and details.'); return;
    }
    if (applicationUrl && !/^https:\/\//i.test(applicationUrl)) { sendError(response, 400, 'Application links must start with https://.'); return; }
    const opportunity = { id: randomUUID(), title, category, description, organization, location, compensation, requirements, deadline, applicationUrl };
    await pool.execute('INSERT INTO opportunities (id,title,category,description,organization,location,compensation,requirements_text,deadline,application_url) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [opportunity.id,opportunity.title,opportunity.category,opportunity.description,opportunity.organization,opportunity.location,opportunity.compensation,opportunity.requirements,opportunity.deadline,opportunity.applicationUrl || null]);
    sendJson(response, 201, opportunity); return;
  }
  sendError(response, 404, 'API route not found.');
}

const localExpoOrigins = new Set([
  'http://localhost:8081', 'http://127.0.0.1:8081',
  'http://localhost:8082', 'http://127.0.0.1:8082',
  'http://localhost:19006', 'http://127.0.0.1:19006'
]);
export function handleApiRequest(request, response) {
  const origin = request.headers.origin;
  const configuredOrigins = (process.env.VAYRO_ALLOWED_ORIGINS || '').split(',').map((value) => value.trim()).filter(Boolean);
  const vercelOrigin = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '';
  if (origin && (localExpoOrigins.has(origin) || configuredOrigins.includes(origin) || origin === vercelOrigin)) {
    response.setHeader('Access-Control-Allow-Origin', origin);
    response.setHeader('Vary', 'Origin');
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }
  if (request.method === 'OPTIONS') { response.writeHead(204); response.end(); return; }
  route(request, response).catch((error) => {
    console.error(error);
    if (!response.headersSent) sendError(response, 500, 'The VAYRO server could not complete that request.');
    else response.end();
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createServer(handleApiRequest);
  server.listen(port, host, () => {
    console.log(`VAYRO preview: http://${host === '0.0.0.0' ? '127.0.0.1' : host}:${port}`);
    console.log(host === '127.0.0.1'
      ? 'The API is local-only. Connect a MySQL database in backend/.env.'
      : 'The API is available to devices that can reach this computer.');
  });
}
