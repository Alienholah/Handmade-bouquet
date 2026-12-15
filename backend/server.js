/* ============================================================
   Handmade Bouquet — Backend Server
   Express API + serves the website.
   Admin routes are protected: only users with role "admin"
   (logged in with the admin account) can access them.
   ============================================================ */
require("dotenv").config();
const express = require("express");
const cookieParser = require("cookie-parser");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const path = require("path");
const { getDB, saveDB, uid } = require("./store");

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || "dev-only-change-me-in-production";
const ROOT_DIR = path.join(__dirname, "..");

const DELIVERY_FEES = {
    "Kathmandu": 150,
    "Lalitpur": 150,
    "Bhaktapur": 200,
    "Pokhara": 250,
    "Pickup": 0,
    "Other": 300
};
const PROMO_CODES = { "BLOOM10": 0.10 };
const ORDER_STATUSES = ["Pending", "Confirmed", "Delivered", "Cancelled"];

app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

/* Never serve server code or the database folder as static files */
app.use((req, res, next) => {
    const p = req.path.toLowerCase();
    if (p.startsWith("/backend") || p.startsWith("/.git") || p.startsWith("/node_modules")) {
        return res.status(404).json({ error: "Not found" });
    }
    next();
});

/* ------------------------------------------------------------
   Helpers
   ------------------------------------------------------------ */
function publicUser(u) {
    return { id: u.id, name: u.name, email: u.email, phone: u.phone || "", role: u.role, createdAt: u.createdAt };
}

function issueToken(res, user) {
    const token = jwt.sign(
        { sub: user.id, email: user.email, role: user.role },
        JWT_SECRET,
        { expiresIn: "7d" }
    );
    res.cookie("hb_token", token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: "/"
    });
    return token;
}

function requireAuth(req, res, next) {
    const token = req.cookies.hb_token;
    if (!token) return res.status(401).json({ error: "Please log in first." });
    try {
        req.user = jwt.verify(token, JWT_SECRET);
        next();
    } catch (e) {
        return res.status(401).json({ error: "Session expired. Please log in again." });
    }
}

function requireAdmin(req, res, next) {
    requireAuth(req, res, () => {
        if (req.user.role !== "admin") {
            return res.status(403).json({ error: "Access denied. Admin only." });
        }
        next();
    });
}

const isEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || "").trim());
const isPhoneNP = v => /^(\+977|977|0)?9[678]\d{8}$/.test(String(v || "").replace(/[\s\-\(\)]/g, ""));
const isStrongPassword = v => typeof v === "string" && v.length >= 8 && /[a-zA-Z]/.test(v) && /\d/.test(v);

/* Tiny in-memory login rate limiter (5 attempts / minute / IP) */
const loginAttempts = new Map();
function loginLimiter(req, res, next) {
    const key = req.ip;
    const now = Date.now();
    const hits = (loginAttempts.get(key) || []).filter(t => now - t < 60000);
    if (hits.length >= 5) {
        return res.status(429).json({ error: "Too many login attempts. Please wait a minute and try again." });
    }
    hits.push(now);
    loginAttempts.set(key, hits);
    next();
}

/* ------------------------------------------------------------
   Seed the admin account on first run
   Change ADMIN_PASSWORD in backend/.env before going live!
   ------------------------------------------------------------ */
function seedAdmin() {
    const db = getDB();
    const email = (process.env.ADMIN_EMAIL || "admin@handmadebouquet.com").toLowerCase();
    if (!db.users.some(u => u.email === email)) {
        const password = process.env.ADMIN_PASSWORD || "admin123";
        db.users.push({
            id: uid("u_"),
            name: "Store Admin",
            email: email,
            phone: "",
            passwordHash: bcrypt.hashSync(password, 10),
            role: "admin",
            createdAt: new Date().toISOString()
        });
        saveDB();
        console.log("Admin account created:");
        console.log("  Email   :", email);
        console.log("  Password:", process.env.ADMIN_PASSWORD ? "(from .env)" : "admin123 — CHANGE THIS in backend/.env!");
    }
}

/* ------------------------------------------------------------
   Auth API
   ------------------------------------------------------------ */
app.post("/api/auth/signup", (req, res) => {
    const { name, email, phone, password } = req.body || {};
    const db = getDB();

    if (!name || String(name).trim().length < 2) return res.status(400).json({ error: "Please enter your full name." });
    if (!isEmail(email)) return res.status(400).json({ error: "Please enter a valid email address." });
    if (!isPhoneNP(phone)) return res.status(400).json({ error: "Please enter a valid Nepali mobile number." });
    if (!isStrongPassword(password)) return res.status(400).json({ error: "Password must be at least 8 characters and contain a letter and a number." });

    const cleanEmail = String(email).trim().toLowerCase();
    if (db.users.some(u => u.email === cleanEmail)) {
        return res.status(409).json({ error: "An account with this email already exists. Please log in." });
    }

    const user = {
        id: uid("u_"),
        name: String(name).trim(),
        email: cleanEmail,
        phone: String(phone).trim(),
        passwordHash: bcrypt.hashSync(password, 10),
        role: "customer",
        createdAt: new Date().toISOString()
    };
    db.users.push(user);
    saveDB();
    issueToken(res, user);
    return res.status(201).json({ message: "Account created.", user: publicUser(user) });
});

app.post("/api/auth/login", loginLimiter, (req, res) => {
    const { email, password } = req.body || {};
    const db = getDB();

    if (!isEmail(email)) return res.status(400).json({ error: "Please enter a valid email address." });
    if (!password) return res.status(400).json({ error: "Password is required." });

    const user = db.users.find(u => u.email === String(email).trim().toLowerCase());
    if (!user || !bcrypt.compareSync(String(password), user.passwordHash)) {
        return res.status(401).json({ error: "Invalid email or password." });
    }
    issueToken(res, user);
    return res.json({ message: "Logged in.", user: publicUser(user) });
});

app.post("/api/auth/logout", (req, res) => {
    res.clearCookie("hb_token", { path: "/" });
    return res.json({ message: "Logged out." });
});

app.get("/api/auth/me", requireAuth, (req, res) => {
    const user = getDB().users.find(u => u.id === req.user.sub);
    if (!user) return res.status(401).json({ error: "User not found." });
    return res.json({ user: publicUser(user) });
});

/* Forgot password: backend exists, but email sending needs an
   SMTP provider configured later. We respond honestly. */
app.post("/api/auth/forgot-password", (req, res) => {
    const { email } = req.body || {};
    if (!isEmail(email)) return res.status(400).json({ error: "Please enter a valid email address." });
    const db = getDB();
    const exists = db.users.some(u => u.email === String(email).trim().toLowerCase());
    if (!exists) return res.status(404).json({ error: "No account found with this email." });
    return res.json({
        message: "We found your account. Password reset emails are not set up yet — please contact the shop on WhatsApp and we will help you reset it."
    });
});

/* ------------------------------------------------------------
   Products API (public read, admin write)
   ------------------------------------------------------------ */
app.get("/api/products", (req, res) => {
    return res.json({ products: getDB().products });
});

function validateProduct(body) {
    const name = String((body || {}).name || "").trim();
    const price = Number((body || {}).price);
    const image = path.basename(String((body || {}).image || "").trim());
    if (name.length < 2) return "Product name is required.";
    if (!Number.isFinite(price) || price <= 0) return "Price must be a number greater than 0.";
    if (!/^[\w\-\.]+\.(jpg|jpeg|png|webp|svg)$/i.test(image)) return "Image must be a file name like product-1.jpg";
    return null;
}

app.post("/api/admin/products", requireAdmin, (req, res) => {
    const err = validateProduct(req.body);
    if (err) return res.status(400).json({ error: err });
    const db = getDB();
    const product = {
        _id: uid("p_"),
        name: String(req.body.name).trim(),
        price: Math.round(Number(req.body.price)),
        category: String(req.body.category || "fuzzy-wire").trim(),
        image: path.basename(String(req.body.image).trim()),
        badge: String(req.body.badge || "").trim()
    };
    db.products.push(product);
    saveDB();
    return res.status(201).json({ product });
});

app.put("/api/admin/products/:id", requireAdmin, (req, res) => {
    const err = validateProduct(req.body);
    if (err) return res.status(400).json({ error: err });
    const db = getDB();
    const product = db.products.find(p => p._id === req.params.id);
    if (!product) return res.status(404).json({ error: "Product not found." });
    product.name = String(req.body.name).trim();
    product.price = Math.round(Number(req.body.price));
    product.category = String(req.body.category || product.category).trim();
    product.image = path.basename(String(req.body.image).trim());
    product.badge = String(req.body.badge || "").trim();
    saveDB();
    return res.json({ product });
});

app.delete("/api/admin/products/:id", requireAdmin, (req, res) => {
    const db = getDB();
    const before = db.products.length;
    db.products = db.products.filter(p => p._id !== req.params.id);
    if (db.products.length === before) return res.status(404).json({ error: "Product not found." });
    saveDB();
    return res.json({ message: "Product deleted." });
});

/* ------------------------------------------------------------
   Orders API (public checkout -> admin manages)
   ------------------------------------------------------------ */
app.post("/api/orders", (req, res) => {
    const db = getDB();
    const b = req.body || {};
    const customer = b.customer || {};

    if (!customer.name || String(customer.name).trim().length < 2) return res.status(400).json({ error: "Please enter your full name." });
    if (!isPhoneNP(customer.phone)) return res.status(400).json({ error: "Please enter a valid phone number." });
    if (!isEmail(customer.email)) return res.status(400).json({ error: "Please enter a valid email address." });
    if (!DELIVERY_FEES.hasOwnProperty(b.city)) return res.status(400).json({ error: "Please select a valid delivery city." });
    if (!b.address || String(b.address).trim().length < 8) return res.status(400).json({ error: "Please enter your full delivery address." });
    if (!Array.isArray(b.items) || !b.items.length) return res.status(400).json({ error: "Your bag is empty." });

    // Prices are always taken from the database, never from the client
    const items = [];
    let subtotal = 0;
    for (const line of b.items) {
        const p = db.products.find(x => x._id === line.id);
        const qty = Math.max(1, Math.min(99, parseInt(line.qty, 10) || 0));
        if (!p || qty < 1) return res.status(400).json({ error: "A product in your bag is no longer available." });
        items.push({ _id: p._id, name: p.name, price: p.price, qty: qty });
        subtotal += p.price * qty;
    }

    const promo = String(b.promo || "").toUpperCase();
    const discount = PROMO_CODES[promo] ? Math.round(subtotal * PROMO_CODES[promo]) : 0;
    const delivery = DELIVERY_FEES[b.city];
    const total = subtotal - discount + delivery;

    const orderId = "HB-" + new Date().toISOString().slice(0, 10).replace(/-/g, "") + "-" + Math.floor(1000 + Math.random() * 9000);

    const order = {
        id: orderId,
        createdAt: new Date().toISOString(),
        customer: {
            name: String(customer.name).trim(),
            phone: String(customer.phone).trim(),
            email: String(customer.email).trim().toLowerCase()
        },
        city: b.city,
        address: String(b.address).trim(),
        landmark: String(b.landmark || "").trim(),
        date: String(b.date || "").trim(),
        time: String(b.time || "").trim(),
        gift: String(b.gift || "").trim().slice(0, 200),
        payment: String(b.payment || "Cash on Delivery"),
        items: items,
        subtotal: subtotal,
        discount: discount,
        promo: discount ? promo : "",
        delivery: delivery,
        total: total,
        status: "Pending"
    };

    db.orders.push(order);
    saveDB();
    return res.status(201).json({ message: "Order placed.", order: order });
});

app.get("/api/admin/orders", requireAdmin, (req, res) => {
    const orders = [...getDB().orders].reverse();
    return res.json({ orders });
});

app.patch("/api/admin/orders/:id", requireAdmin, (req, res) => {
    const status = String((req.body || {}).status || "");
    if (!ORDER_STATUSES.includes(status)) {
        return res.status(400).json({ error: "Status must be one of: " + ORDER_STATUSES.join(", ") });
    }
    const db = getDB();
    const order = db.orders.find(o => o.id === req.params.id);
    if (!order) return res.status(404).json({ error: "Order not found." });
    order.status = status;
    saveDB();
    return res.json({ order });
});

app.delete("/api/admin/orders/:id", requireAdmin, (req, res) => {
    const db = getDB();
    const before = db.orders.length;
    db.orders = db.orders.filter(o => o.id !== req.params.id);
    if (db.orders.length === before) return res.status(404).json({ error: "Order not found." });
    saveDB();
    return res.json({ message: "Order deleted." });
});

/* ------------------------------------------------------------
   Admin: stats + customers
   ------------------------------------------------------------ */
app.get("/api/admin/stats", requireAdmin, (req, res) => {
    const db = getDB();
    const active = db.orders.filter(o => o.status !== "Cancelled");
    return res.json({
        stats: {
            totalOrders: db.orders.length,
            pendingOrders: db.orders.filter(o => o.status === "Pending").length,
            revenue: active.reduce((s, o) => s + o.total, 0),
            products: db.products.length,
            customers: db.users.filter(u => u.role === "customer").length
        }
    });
});

app.get("/api/admin/users", requireAdmin, (req, res) => {
    const users = getDB().users.map(publicUser).reverse();
    return res.json({ users });
});

/* ------------------------------------------------------------
   Serve the website
   ------------------------------------------------------------ */
app.use(express.static(ROOT_DIR, { index: false }));

app.get("/", (req, res) => res.sendFile(path.join(ROOT_DIR, "index.html")));

app.use("/api", (req, res) => res.status(404).json({ error: "API route not found." }));

seedAdmin();
app.listen(PORT, () => {
    console.log("Handmade Bouquet server running at http://localhost:" + PORT);
    console.log("Admin dashboard: http://localhost:" + PORT + "/admin.html");
});
