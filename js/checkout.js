/* ============================================================
   Handmade Bouquet — Checkout
   Frontend only: no payment is processed here.
   Orders are confirmed with the shop on WhatsApp.
   Ready for a future backend (Node/Express/MongoDB).
   ============================================================ */

/* Keep in sync with PRODUCTS in js/script.js */
let PRODUCTS = [
    { _id: "p1", name: "Pink Fuzzy Wire Rose Bouquet", price: 1500, image: "product-1.jpg" },
    { _id: "p2", name: "Purple Fuzzy Wire Tulip Bouquet", price: 1200, image: "product-2.jpg" },
    { _id: "p3", name: "Red Fuzzy Wire Rose Bouquet", price: 1800, image: "product-3.jpg" },
    { _id: "p4", name: "Pastel Daisy Flower Pot", price: 1400, image: "product-4.jpg" }
];

const DELIVERY_FEES = {
    "Kathmandu": 150,
    "Lalitpur": 150,
    "Bhaktapur": 200,
    "Pokhara": 250,
    "Pickup": 0,
    "Other": 300
};

const PROMO_CODES = { "BLOOM10": 0.10 };
const WHATSAPP_NUMBER = "9779845398609";
const IMG = "assets/images/";

const FALLBACK = "data:image/svg+xml;utf8," + encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' fill='#F3DDE2'/><g fill='#C98291' opacity='.6'><circle cx='50' cy='38' r='9'/><circle cx='50' cy='62' r='9'/><circle cx='38' cy='50' r='9'/><circle cx='62' cy='50' r='9'/></g><circle cx='50' cy='50' r='6' fill='#FFF8F0'/></svg>"
);

const $ = (s, c = document) => c.querySelector(s);
const fmt = n => "Rs. " + n.toLocaleString("en-IN");

/* Cart lives in the same localStorage key as the homepage drawer */
function loadCart() {
    try {
        const raw = JSON.parse(localStorage.getItem("hb_cart") || "[]");
        return (Array.isArray(raw) ? raw : [])
            .filter(i => PRODUCTS.some(p => p._id === i.id) && i.qty > 0)
            .map(i => ({ id: i.id, qty: i.qty }));
    } catch (e) { return []; }
}
function saveCart() {
    try { localStorage.setItem("hb_cart", JSON.stringify(cart)); } catch (e) {}
}

let cart = loadCart();
let promo = null; // applied promo code

/* Sync products from the backend (admin edits appear here automatically).
   Falls back silently to the list above if the server is unreachable. */
fetch("/api/products")
    .then(r => r.ok ? r.json() : Promise.reject(new Error("no api")))
    .then(data => {
        const list = (data.products || [])
            .map(p => ({ ...p, _id: p._id || p.id }))
            .filter(p => p._id && p.name && typeof p.price === "number");
        if (list.length) {
            PRODUCTS = list;
            cart = loadCart();
            renderSummary();
        }
    })
    .catch(() => {});

function subtotal() {
    return cart.reduce((s, i) => {
        const p = PRODUCTS.find(x => x._id === i.id);
        return s + (p ? p.price * i.qty : 0);
    }, 0);
}
function discount() {
    return promo ? Math.round(subtotal() * PROMO_CODES[promo]) : 0;
}
function deliveryFee() {
    const city = $("#coCity").value;
    return (city in DELIVERY_FEES) ? DELIVERY_FEES[city] : null;
}
function grandTotal() {
    const fee = deliveryFee();
    return subtotal() - discount() + (fee === null ? 0 : fee);
}

/* ------------------------------------------------------------------
   Summary rendering
   ------------------------------------------------------------------ */
function renderSummary() {
    const box = $("#summaryItems");

    if (!cart.length) {
        $("#checkoutGrid").hidden = true;
        $("#emptyCart").hidden = false;
        return;
    }
    $("#checkoutGrid").hidden = false;
    $("#emptyCart").hidden = true;

    box.innerHTML = cart.map(i => {
        const p = PRODUCTS.find(x => x._id === i.id);
        return `<div class="summary-item" data-id="${p._id}">
            <img src="${IMG}${p.image}" alt="${p.name}" onerror="this.onerror=null;this.src='${FALLBACK}'">
            <div class="summary-info">
                <h4>${p.name}</h4>
                <p>${fmt(p.price)} × ${i.qty} = <strong>${fmt(p.price * i.qty)}</strong></p>
                <span class="summary-qty">
                    <button type="button" data-act="dec" aria-label="Decrease quantity">−</button>
                    <span>${i.qty}</span>
                    <button type="button" data-act="inc" aria-label="Increase quantity">+</button>
                </span>
            </div>
            <button type="button" class="summary-remove" data-act="remove">Remove</button>
        </div>`;
    }).join("");

    $("#sumSubtotal").textContent = fmt(subtotal());

    const discRow = $("#discountRow");
    if (discount() > 0) {
        discRow.hidden = false;
        $("#sumDiscount").textContent = "− " + fmt(discount());
    } else {
        discRow.hidden = true;
    }

    const fee = deliveryFee();
    $("#sumDelivery").textContent = fee === null ? "Select a city" : (fee === 0 ? "Free (Pickup)" : fmt(fee));
    $("#sumTotal").textContent = fmt(grandTotal());
}

$("#summaryItems").addEventListener("click", e => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    const id = e.target.closest(".summary-item").dataset.id;
    const item = cart.find(i => i.id === id);
    if (!item) return;

    if (btn.dataset.act === "inc") item.qty++;
    if (btn.dataset.act === "dec") item.qty--;
    if (btn.dataset.act === "remove" || item.qty <= 0) {
        cart = cart.filter(i => i.id !== id);
    }
    saveCart();
    renderSummary();
});

$("#coCity").addEventListener("change", () => {
    clearError($("#coCity"));
    renderSummary();
});

/* Promo code */
$("#promoForm").addEventListener("submit", e => {
    e.preventDefault();
    const code = $("#promoInput").value.trim().toUpperCase();
    const msg = $("#promoMsg");

    if (code in PROMO_CODES) {
        promo = code;
        msg.textContent = code + " applied — " + Math.round(PROMO_CODES[code] * 100) + "% off your subtotal.";
        msg.className = "promo-msg ok";
    } else {
        promo = null;
        msg.textContent = code ? "That code is not valid." : "Enter a promo code first.";
        msg.className = "promo-msg err";
    }
    renderSummary();
});

/* ------------------------------------------------------------------
   Validation helpers
   ------------------------------------------------------------------ */
function showError(field, message) {
    const group = field.closest(".form-group");
    if (!group) return;
    let el = group.querySelector(".field-error");
    if (!el) {
        el = document.createElement("p");
        el.className = "field-error";
        el.setAttribute("role", "alert");
        group.appendChild(el);
    }
    el.textContent = message;
    field.classList.add("invalid");
    field.setAttribute("aria-invalid", "true");
}
function clearError(field) {
    const group = field.closest(".form-group");
    if (!group) return;
    const el = group.querySelector(".field-error");
    if (el) el.textContent = "";
    field.classList.remove("invalid");
    field.removeAttribute("aria-invalid");
}
function isValidEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()); }
function isValidPhoneNP(v) {
    const cleaned = v.replace(/[\s\-\(\)]/g, "");
    return /^(\+977|977|0)?9[678]\d{8}$/.test(cleaned);
}

const form = $("#checkoutForm");
form.querySelectorAll("input, select, textarea").forEach(el => {
    el.addEventListener("input", () => clearError(el));
    el.addEventListener("change", () => clearError(el));
});

/* Delivery date cannot be in the past */
const dateField = $("#coDate");
dateField.min = new Date().toISOString().split("T")[0];

/* ------------------------------------------------------------------
   Place order -> WhatsApp confirmation
   ------------------------------------------------------------------ */
function placeOrder(e) {
    e.preventDefault();
    const alertBox = $("#checkoutAlert");
    alertBox.hidden = true;

    const nameF = $("#coName"), phoneF = $("#coPhone"), emailF = $("#coEmail");
    const cityF = $("#coCity"), addrF = $("#coAddress");

    let ok = true;
    const fail = (field, msg) => { showError(field, msg); ok = false; };

    if (nameF.value.trim().length < 2) fail(nameF, "Please enter your full name.");
    if (!isValidPhoneNP(phoneF.value)) fail(phoneF, "Please enter a valid Nepali mobile number (e.g. 9841234567).");
    if (!isValidEmail(emailF.value)) fail(emailF, "Please enter a valid email address.");

    if (!cityF.value) fail(cityF, "Please select your city.");
    if (addrF.value.trim().length < 8) fail(addrF, "Please enter your full delivery address.");
    if (!dateField.value) fail(dateField, "Please choose a delivery date.");
    else if (dateField.value < dateField.min) fail(dateField, "Delivery date cannot be in the past.");

    if (!cart.length) {
        alertBox.textContent = "Your bag is empty. Add a bouquet first.";
        alertBox.hidden = false;
        return;
    }
    if (!ok) {
        alertBox.textContent = "Please fix the highlighted fields above.";
        alertBox.hidden = false;
        form.querySelector(".invalid")?.focus();
        return;
    }

    const payment = (form.querySelector("input[name='payment']:checked") || {}).value || "Cash on Delivery";
    const fee = deliveryFee();
    const orderId = "HB-" + new Date().toISOString().slice(0, 10).replace(/-/g, "") + "-" +
        Math.floor(1000 + Math.random() * 9000);

    const lines = cart.map(i => {
        const p = PRODUCTS.find(x => x._id === i.id);
        return `- ${p.name} x${i.qty} = ${fmt(p.price * i.qty)}`;
    });

    const order = {
        id: orderId,
        name: nameF.value.trim(),
        phone: phoneF.value.trim(),
        email: emailF.value.trim(),
        city: cityF.value,
        address: addrF.value.trim(),
        landmark: $("#coLandmark").value.trim(),
        date: dateField.value,
        time: $("#coTime").value,
        gift: $("#coGift").value.trim(),
        payment: payment,
        items: cart.map(i => ({ ...i })),
        subtotal: subtotal(),
        discount: discount(),
        promo: promo || "",
        delivery: fee,
        total: grandTotal()
    };

    const payload = {
        customer: { name: order.name, phone: order.phone, email: order.email },
        city: order.city, address: order.address, landmark: order.landmark,
        date: order.date, time: order.time, gift: order.gift,
        payment: order.payment, promo: order.promo, items: order.items
    };

    const submitBtn = form.querySelector('[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    /* Save the order to the backend first (server recalculates all prices).
       If the server is unreachable, fall back to the local order + WhatsApp. */
    fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    }).then(res => res.ok ? res.json() : Promise.reject(new Error("order rejected")))
      .catch(() => null)
      .then(saved => {
          const finalId = saved && saved.order ? saved.order.id : orderId;
          if (saved && saved.order) order.total = saved.order.total;
          order.id = finalId;

    const message =
`*New Order ${finalId} — Handmade Bouquet*

${lines.join("\n")}

Subtotal: ${fmt(order.subtotal)}` +
(discount() ? `\nDiscount (${promo}): − ${fmt(discount())}` : "") +
`\nDelivery (${order.city}): ${fee === 0 ? "Free (Pickup)" : fmt(fee)}
*Total: ${fmt(order.total)}*

Name: ${order.name}
Phone: ${order.phone}
Email: ${order.email}
Delivery date: ${order.date} (${order.time})
Address: ${order.address}${order.landmark ? ", Landmark: " + order.landmark : ""}
Payment: ${order.payment}` +
(order.gift ? `\nGift message: "${order.gift}"` : "");

    const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

    // Save last order (order details only — never payment/card data)
    try { localStorage.setItem("hb_last_order", JSON.stringify(order)); } catch (err) {}

    // Clear the bag now that the order snapshot is saved
    cart = [];
    promo = null;
    saveCart();
    $("#promoInput").value = "";
    $("#promoMsg").textContent = "";

    // Show confirmation
    $("#checkoutGrid").hidden = true;
    $("#emptyCart").hidden = true;
    $("#orderIdText").textContent = finalId;
    $("#confirmedDetails").textContent =
`Items: ${order.items.length} bouquet(s)
Total: ${fmt(order.total)} (${order.payment})
Deliver to: ${order.name}, ${order.city} — ${order.date}, ${order.time}
Phone: ${order.phone}`;
    $("#waConfirmLink").href = waUrl;
    $("#orderConfirmed").hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });

    window.open(waUrl, "_blank");
      });
}

form.addEventListener("submit", placeOrder);

/* ------------------------------------------------------------------ */
$("#year").textContent = new Date().getFullYear();
renderSummary();
