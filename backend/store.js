/* Simple JSON-file database.
   Data lives in backend/data/db.json (created automatically on first run).
   Good for a small shop; can be swapped for MongoDB later without
   changing the API routes in server.js. */
const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(__dirname, "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

const SEED_PRODUCTS = [
    { _id: "p1", name: "Pink Fuzzy Wire Rose Bouquet", price: 1500, category: "fuzzy-wire", image: "product-1.jpg", badge: "Bestseller" },
    { _id: "p2", name: "Purple Fuzzy Wire Tulip Bouquet", price: 1200, category: "fuzzy-wire", image: "product-2.jpg", badge: "New" },
    { _id: "p3", name: "Red Fuzzy Wire Rose Bouquet", price: 1800, category: "fuzzy-wire", image: "product-3.jpg", badge: "Bestseller" },
    { _id: "p4", name: "Pastel Daisy Flower Pot", price: 1400, category: "flower-pot", image: "product-4.jpg", badge: "" }
];

function defaultDB() {
    return {
        users: [],
        orders: [],
        products: SEED_PRODUCTS
    };
}

function loadDB() {
    try {
        if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
        if (!fs.existsSync(DB_FILE)) {
            const db = defaultDB();
            saveDB(db);
            return db;
        }
        const parsed = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
        return {
            users: parsed.users || [],
            orders: parsed.orders || [],
            products: (parsed.products && parsed.products.length) ? parsed.products : SEED_PRODUCTS
        };
    } catch (e) {
        console.error("Could not read database, starting fresh:", e.message);
        return defaultDB();
    }
}

let db = loadDB();

function saveDB() {
    try {
        if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
        fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf8");
    } catch (e) {
        console.error("Could not save database:", e.message);
    }
}

function uid(prefix) {
    return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

module.exports = { getDB: () => db, saveDB, uid };
