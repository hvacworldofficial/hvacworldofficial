const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'submissions.json');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, JSON.stringify({ enquiries: [], suppliers: [], products: [], orders: [] }, null, 2));
if (!process.env.SESSION_SECRET || !process.env.OWNER_PASSWORD) {
  console.error('Set SESSION_SECRET and OWNER_PASSWORD environment variables before starting. See README.md');
  process.exit(1);
}
const ownerUser = process.env.OWNER_USERNAME || 'owner';
const ownerHash = bcrypt.hashSync(process.env.OWNER_PASSWORD, 12);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '20kb' }));
app.use(express.urlencoded({ extended: false, limit: '20kb' }));
app.use(session({
  name: 'hvacworld.sid', secret: process.env.SESSION_SECRET,
  resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 2 * 60 * 60 * 1000 }
}));
app.use(express.static(path.join(__dirname, 'public')));
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false });
app.use('/api/', limiter);
function readDb() { try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { return { enquiries: [], suppliers: [], products: [], orders: [] }; } }
function writeDb(db) { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); }
function ensureDb(db) { for (const k of ['enquiries','suppliers','products','orders']) if (!Array.isArray(db[k])) db[k] = []; return db; }
function clean(v, max = 500) { return String(v || '').trim().replace(/[<>]/g, '').slice(0, max); }
function validEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }
function requireOwner(req, res, next) { if (!req.session.owner) return res.status(401).json({ error: 'Please sign in again.' }); next(); }
app.post('/api/enquiry', (req, res) => {
  const name = clean(req.body.name, 100), email = clean(req.body.email, 150), phone = clean(req.body.phone, 40), subject = clean(req.body.subject, 120), message = clean(req.body.message, 2000);
  if (!name || !validEmail(email) || !message) return res.status(400).json({ error: 'Please enter your name, valid email and message.' });
  const db = ensureDb(readDb()); db.enquiries.unshift({ id: Date.now().toString(36), name, email, phone, subject, message, createdAt: new Date().toISOString() }); writeDb(db);
  res.json({ ok: true, message: 'Thank you. Your enquiry has been received.' });
});
app.post('/api/supplier', (req, res) => {
  const company = clean(req.body.company, 150), contact = clean(req.body.contact, 100), email = clean(req.body.email, 150), phone = clean(req.body.phone, 40), city = clean(req.body.city, 100), category = clean(req.body.category, 100), details = clean(req.body.details, 1500);
  if (!company || !contact || !validEmail(email)) return res.status(400).json({ error: 'Company, contact person and valid email are required.' });
  const db = ensureDb(readDb()); db.suppliers.unshift({ id: Date.now().toString(36), company, contact, email, phone, city, category, details, createdAt: new Date().toISOString() }); writeDb(db);
  res.json({ ok: true, message: 'Supplier interest registered. We will review your details.' });
});
app.post('/api/owner/login', (req, res) => {
  const username = clean(req.body.username, 100), password = String(req.body.password || '');
  if (username !== ownerUser || !bcrypt.compareSync(password, ownerHash)) return res.status(401).json({ error: 'Incorrect username or password.' });
  req.session.regenerate(err => { if (err) return res.status(500).json({ error: 'Could not create session.' }); req.session.owner = true; res.json({ ok: true }); });
});
app.post('/api/owner/logout', requireOwner, (req, res) => req.session.destroy(() => res.json({ ok: true })));
app.get('/api/products', (req, res) => { const db=ensureDb(readDb()); res.json(db.products.filter(p=>p.status==='active')); });
app.post('/api/supplier/product', (req, res) => {
  const company=clean(req.body.company,150), contact=clean(req.body.contact,100), email=clean(req.body.email,150), name=clean(req.body.name,150), category=clean(req.body.category,100), description=clean(req.body.description,1000), price=Number(req.body.price), currency=clean(req.body.currency||'INR',3), unit=clean(req.body.unit||'piece',30);
  if(!company||!contact||!validEmail(email)||!name||!category||!Number.isFinite(price)||price<=0) return res.status(400).json({error:'Company, contact, valid email, product, category and positive price are required.'});
  const db=ensureDb(readDb()); db.products.unshift({id:Date.now().toString(36),company,contact,email,name,category,description,price,currency,unit,status:'pending',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}); writeDb(db);
  res.json({ok:true,message:'Product submitted for owner verification. It will appear publicly after approval.'});
});
app.get('/api/owner/data', requireOwner, (req, res) => res.json(ensureDb(readDb())));
app.post('/api/owner/product', requireOwner, (req,res)=>{const name=clean(req.body.name,150),category=clean(req.body.category,100),company=clean(req.body.company,150),description=clean(req.body.description,1000),price=Number(req.body.price),currency=clean(req.body.currency||'INR',3),unit=clean(req.body.unit||'piece',30);if(!name||!category||!Number.isFinite(price)||price<=0)return res.status(400).json({error:'Enter product, category and a positive price.'});const db=ensureDb(readDb());const product={id:Date.now().toString(36),name,category,company,description,price,currency,unit,status:'active',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};db.products.unshift(product);writeDb(db);res.json({ok:true,product});});
app.post('/api/owner/product/:id/approve', requireOwner, (req,res)=>{const db=ensureDb(readDb());const p=db.products.find(x=>x.id===req.params.id);if(!p)return res.status(404).json({error:'Product not found'});p.status='active';p.updatedAt=new Date().toISOString();writeDb(db);res.json({ok:true});});
app.post('/api/payments/create-order', async (req,res)=>{try{if(!process.env.RAZORPAY_KEY_ID||!process.env.RAZORPAY_KEY_SECRET)return res.status(503).json({error:'Online payment is not activated yet. The site owner must configure Razorpay keys.'});const amount=Math.round(Number(req.body.amount)*100),receipt=clean(req.body.receipt||('hw_'+Date.now()),40);if(!Number.isInteger(amount)||amount<100)return res.status(400).json({error:'Minimum payment is ₹1.00'});const auth=Buffer.from(process.env.RAZORPAY_KEY_ID+':'+process.env.RAZORPAY_KEY_SECRET).toString('base64');const rr=await fetch('https://api.razorpay.com/v1/orders',{method:'POST',headers:{Authorization:'Basic '+auth,'Content-Type':'application/json'},body:JSON.stringify({amount,currency:'INR',receipt,payment_capture:1})});const order=await rr.json();if(!rr.ok)return res.status(502).json({error:order.error?.description||'Payment provider rejected the order.'});const db=ensureDb(readDb());db.orders.unshift({id:order.id,amount,currency:'INR',status:'created',createdAt:new Date().toISOString()});writeDb(db);res.json({keyId:process.env.RAZORPAY_KEY_ID,orderId:order.id,amount:order.amount,currency:order.currency});}catch(e){res.status(502).json({error:'Could not create payment order.'});}});
app.post('/api/payments/verify', (req,res)=>{const {razorpay_order_id,razorpay_payment_id,razorpay_signature}=req.body||{};if(!process.env.RAZORPAY_KEY_SECRET)return res.status(503).json({error:'Payment provider is not configured.'});const expected=require('crypto').createHmac('sha256',process.env.RAZORPAY_KEY_SECRET).update(razorpay_order_id+'|'+razorpay_payment_id).digest('hex');if(!razorpay_order_id||!razorpay_payment_id||!razorpay_signature||expected!==razorpay_signature)return res.status(400).json({error:'Payment signature verification failed.'});const db=ensureDb(readDb());const o=db.orders.find(x=>x.id===razorpay_order_id);if(o){o.status='paid';o.paymentId=razorpay_payment_id;o.paidAt=new Date().toISOString();writeDb(db);}res.json({ok:true,message:'Payment verified.'});});
app.delete('/api/owner/:type/:id', requireOwner, (req, res) => {
  const { type, id } = req.params; if (!['enquiries', 'suppliers', 'products', 'orders'].includes(type)) return res.status(400).json({ error: 'Invalid record type.' });
  const db = ensureDb(readDb()); db[type] = db[type].filter(x => x.id !== id); writeDb(db); res.json({ ok: true });
});
app.get('/health', (req, res) => res.json({ ok: true, app: 'HVAC WORLD' }));
app.listen(PORT, () => console.log(`HVAC WORLD running on port ${PORT}`));
