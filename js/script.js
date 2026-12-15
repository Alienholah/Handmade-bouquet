/* Sample category data */
const CATEGORIES = [
    { slug: "fuzzy-wire", name: "Fuzzy Wire Bouquets", image: "cat-fuzzy.jpg" },
    { slug: "flower-pot", name: "Flower Pots", image: "cat-pot.jpg" },
    { slug: "single-flower", name: "Single Flowers", image: "cat-single.jpg" },
    { slug: "fillers", name: "Fillers", image: "cat-fillers.jpg" },
    { slug: "bouquet-making-items", name: "Bouquet Making Items", image: "cat-craft.jpg" },
    { slug: "hot-wheels", name: "Hot Wheels Bouquets", image: "cat-hotwheels.jpg" }
];

/* Sample product data */
let PRODUCTS = [
    { _id: "p1", name: "Pink Fuzzy Wire Rose Bouquet", price: 1500, category: "fuzzy-wire", image: "product-1.jpg", badge: "Bestseller" },
    { _id: "p2", name: "Purple Fuzzy Wire Tulip Bouquet", price: 1200, category: "fuzzy-wire", image: "product-2.jpg", badge: "New" },
    { _id: "p3", name: "Red Fuzzy Wire Rose Bouquet", price: 1800, category: "fuzzy-wire", image: "product-3.jpg", badge: "Bestseller" },
    { _id: "p4", name: "Pastel Daisy Flower Pot", price: 1400, category: "flower-pot", image: "product-4.jpg", badge: "" }
];

/* Sample testimonials */
const TESTIMONIALS = [
    { name: "Mrs. Liza", rating: 5, text: "The bouquet looked even prettier in person." },
    { name: "Mrs. Iris", rating: 5, text: "A thoughtful gift that she will keep forever." },
    { name: "Mr. Raj", rating: 4, text: "Lovely colours and careful packaging." }
];

const GALLERY = [
    "gallery-1.jpg",
    "gallery-2.jpg",
    "gallery-3.jpg",
    "gallery-4.jpg",
    "gallery-5.jpg",
    "gallery-6.jpg"
];

const WHATSAPP_NUMBER = "9779845398609";
const WHATSAPP_MESSAGE = "Hello! I'd like to know more about your bouquets.";

const $ = (s, c = document) => c.querySelector(s);
const fmt = n => "Rs. " + n.toLocaleString("en-IN");
const IMG = "assets/images/";

const FALLBACK = "data:image/svg+xml;utf8," + encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' fill='#F3DDE2'/><g fill='#C98291' opacity='.6'><circle cx='50' cy='38' r='9'/><circle cx='50' cy='62' r='9'/><circle cx='38' cy='50' r='9'/><circle cx='62' cy='50' r='9'/></g><circle cx='50' cy='50' r='6' fill='#FFF8F0'/></svg>"
);

const img = (file, alt) =>
    `<img src="${IMG}${file}" data-file="${file}" alt="${alt}" loading="lazy">`;

/* Cart (saved in localStorage as [{id, qty}] — prices always come from PRODUCTS) */
function loadCart() {
    try {
        const raw = JSON.parse(localStorage.getItem("hb_cart") || "[]");
        return (Array.isArray(raw) ? raw : [])
            .filter(i => PRODUCTS.some(p => p._id === i.id) && i.qty > 0)
            .map(i => ({ id: i.id, qty: i.qty }));
    } catch (e) { return []; }
}
function saveCart() {
    try { localStorage.setItem("hb_cart", JSON.stringify(cartItems)); } catch (e) {}
}
function cartTotalQty() { return cartItems.reduce((s, i) => s + i.qty, 0); }
function cartSubtotal() {
    return cartItems.reduce((s, i) => {
        const p = PRODUCTS.find(x => x._id === i.id);
        return s + (p ? p.price * i.qty : 0);
    }, 0);
}

let cartItems = loadCart();

/* Wishlist (saved in localStorage as product ids) */
let wished = new Set();
try { wished = new Set(JSON.parse(localStorage.getItem("hb_wishlist") || "[]")); } catch (e) {}
function saveWishlist() {
    try { localStorage.setItem("hb_wishlist", JSON.stringify([...wished])); } catch (e) {}
}

function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.remove("show"), 2200);
}

function bindImages() {
    document.querySelectorAll("img").forEach(i => {
        try {
            const v = localStorage.getItem("hb:" + (i.dataset.file || i.dataset.img));
            if (v) i.src = v;
        } catch (e) {}

        i.onerror = () => {
            i.onerror = null;
            i.src = FALLBACK;
        };

        if (i.complete && !i.naturalWidth) i.onerror();
    });
}

/* Render categories */
$("#catGrid").innerHTML = CATEGORIES.map(c =>
    `<a href="#shop" class="cat">
        ${img(c.image, c.name)}
        <span>${c.name}</span>
        <em>Explore</em>
    </a>`
).join("");

$("#footCats").innerHTML = CATEGORIES.map(c =>
    `<a href="#categories">${c.name}</a>`
).join("");

/* Render testimonials */
$("#testGrid").innerHTML = TESTIMONIALS.map(t =>
    `<figure class="card">
        <div class="stars" aria-label="${t.rating} out of 5">
            ${"★".repeat(t.rating)}${"☆".repeat(5 - t.rating)}
        </div>
        <blockquote>${t.text}</blockquote>
        <figcaption>${t.name}<span>Valued Customer</span></figcaption>
    </figure>`
).join("");

/* Render gallery */
$("#instaGrid").innerHTML = GALLERY.map((g, i) =>
    `<a href="https://instagram.com/" data-placeholder="Instagram">
        ${img(g, "Handmade bouquet photo " + (i + 1))}
    </a>`
).join("");

/* Render products */
function renderProducts(list) {
    $("#prodGrid").innerHTML = list.map(p =>
        `<article class="prod" data-id="${p._id}">
            <div class="pimg">
                ${img(p.image, p.name)}
                ${p.badge ? `<span class="badge">${p.badge}</span>` : ""}
                <button class="wish"
                    aria-pressed="${wished.has(p._id)}"
                    aria-label="Add ${p.name} to wishlist">♥</button>
            </div>
            <h3>${p.name}</h3>
            <p class="price">${fmt(p.price)}</p>
            <button class="btn full add">Add to Cart</button>
        </article>`
    ).join("");

    $("#noResults").hidden = list.length > 0;
    bindImages();
}

renderProducts(PRODUCTS);

/* Sync products from the backend so admin edits show on the homepage.
   Falls back silently to the list above if the server is unreachable. */
fetch("/api/products")
    .then(r => r.ok ? r.json() : Promise.reject(new Error("no api")))
    .then(data => {
        const list = (data.products || [])
            .map(p => ({ ...p, _id: p._id || p.id }))
            .filter(p => p._id && p.name && typeof p.price === "number");
        if (list.length) {
            PRODUCTS = list;
            renderProducts(PRODUCTS);
            if (typeof renderCart === "function") renderCart();
        }
    })
    .catch(() => {});

document.querySelectorAll("[data-img]").forEach(i => {
    i.src = IMG + i.dataset.img;
});

bindImages();

/* Cart drawer */
function renderCart() {
    $("#cartCount").textContent = cartTotalQty();

    const box = $("#cartItems");
    const foot = $("#cartFoot");

    if (!cartItems.length) {
        box.innerHTML = '<p class="cart-empty">Your bag is empty.<br>Add a bouquet to get started.</p>';
        foot.hidden = true;
        return;
    }

    box.innerHTML = cartItems.map(i => {
        const p = PRODUCTS.find(x => x._id === i.id);
        return `<div class="cart-item" data-id="${p._id}">
            <img src="${IMG}${p.image}" data-file="${p.image}" alt="${p.name}">
            <div class="cart-item-info">
                <h4>${p.name}</h4>
                <p>${fmt(p.price)} × ${i.qty} = <strong>${fmt(p.price * i.qty)}</strong></p>
                <div class="qty-row">
                    <button data-act="dec" aria-label="Decrease quantity">−</button>
                    <span>${i.qty}</span>
                    <button data-act="inc" aria-label="Increase quantity">+</button>
                </div>
            </div>
            <button class="cart-remove" data-act="remove" aria-label="Remove ${p.name}">Remove</button>
        </div>`;
    }).join("");

    $("#cartSubtotal").textContent = fmt(cartSubtotal());
    foot.hidden = false;
    bindImages();
}

function openCart() {
    $("#cartDrawer").classList.add("open");
    $("#cartDrawer").setAttribute("aria-hidden", "false");
    const b = $("#cartBackdrop");
    b.hidden = false;
    document.body.style.overflow = "hidden";
}
function closeCart() {
    $("#cartDrawer").classList.remove("open");
    $("#cartDrawer").setAttribute("aria-hidden", "true");
    $("#cartBackdrop").hidden = true;
    document.body.style.overflow = "";
}

$("#cartItems").addEventListener("click", e => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    const id = e.target.closest(".cart-item").dataset.id;
    const item = cartItems.find(i => i.id === id);
    if (!item) return;

    if (btn.dataset.act === "inc") item.qty++;
    if (btn.dataset.act === "dec") item.qty--;
    if (btn.dataset.act === "remove" || item.qty <= 0) {
        cartItems = cartItems.filter(i => i.id !== id);
    }
    saveCart();
    renderCart();
});

$("#closeCart").addEventListener("click", closeCart);
$("#cartBackdrop").addEventListener("click", closeCart);
$("#continueShopping").addEventListener("click", closeCart);
document.addEventListener("keydown", e => { if (e.key === "Escape") closeCart(); });

/* Cart and wishlist */
$("#prodGrid").addEventListener("click", e => {
    const card = e.target.closest(".prod");
    if (!card) return;

    const p = PRODUCTS.find(x => x._id === card.dataset.id);

    if (e.target.closest(".add")) {
        const item = cartItems.find(i => i.id === p._id);
        item ? item.qty++ : cartItems.push({ id: p._id, qty: 1 });
        saveCart();
        renderCart();
        toast(p.name + " added to bag");
        openCart();
    }

    const w = e.target.closest(".wish");

    if (w) {
        const on = !wished.has(p._id);
        on ? wished.add(p._id) : wished.delete(p._id);
        saveWishlist();

        w.setAttribute("aria-pressed", on);
        toast(on ? "Saved to wishlist" : "Removed from wishlist");
    }
});

$("#bagBtn").onclick = () => {
    renderCart();
    cartItems.length ? openCart() : toast("Your bag is empty — add a bouquet from the shop");
};

renderCart();

/* Search */
$("#searchBtn").onclick = () => {
    const f = $("#searchBar");
    f.classList.toggle("open");

    if (f.classList.contains("open")) {
        $("#searchInput").focus();
    }
};

$("#searchBar").addEventListener("submit", e => {
    e.preventDefault();

    const q = $("#searchInput").value.trim().toLowerCase();

    renderProducts(
        PRODUCTS.filter(p => p.name.toLowerCase().includes(q))
    );

    $("#shop").scrollIntoView({ behavior: "smooth" });
});

/* Mobile menu */
const menu = $("#menu");
const burger = $("#burger");

burger.onclick = () => {
    burger.setAttribute("aria-expanded", menu.classList.toggle("open"));
};

menu.addEventListener("click", e => {
    if (e.target.tagName === "A") {
        menu.classList.remove("open");
        burger.setAttribute("aria-expanded", false);
    }
});

addEventListener("scroll", () => {
    $("#nav").classList.toggle("stuck", scrollY > 10);
}, { passive: true });

/* Newsletter */
$("#newsForm").addEventListener("submit", e => {
    e.preventDefault();

    const v = $("#newsEmail").value.trim();
    const m = $("#newsMsg");

    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

    m.textContent = ok
        ? "Thank you! (Demo: nothing was saved.)"
        : "Please enter a valid email address.";

    m.className = "note " + (ok ? "ok" : "err");

    if (ok) e.target.reset();
});

/* WhatsApp */
$("#waFloat").href = $("#waFooter").href =
    `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`;

$("#customBtn").addEventListener("click", () => {
    toast("Tip: message us on WhatsApp with your colour ideas");
});

/* Placeholder links */
document.querySelectorAll("[data-placeholder]").forEach(a => {
    a.addEventListener("click", e => {
        e.preventDefault();
        toast(a.dataset.placeholder + " link is a placeholder");
    });
});

$("#year").textContent = new Date().getFullYear();

/* Hero slider */
(() => {
    const s = $("#slider");
    const slides = [...s.querySelectorAll(":scope > img")];
    const dots = $("#dots");

    let i = 0;
    let timer;

    slides.forEach((_, n) => {
        const b = document.createElement("button");
        b.setAttribute("aria-label", "Photo " + (n + 1));
        b.onclick = () => {
            go(n);
            play();
        };
        dots.append(b);
    });

    function go(n) {
        i = (n + slides.length) % slides.length;

        slides.forEach((x, k) =>
            x.classList.toggle("on", k === i)
        );

        [...dots.children].forEach((d, k) =>
            d.setAttribute("aria-current", k === i)
        );
    }

    function play() {
        clearInterval(timer);

        if (!matchMedia("(prefers-reduced-motion:reduce)").matches) {
            timer = setInterval(() => go(i + 1), 5000);
        }
    }

    s.querySelector(".prev").onclick = () => {
        go(i - 1);
        play();
    };

    s.querySelector(".next").onclick = () => {
        go(i + 1);
        play();
    };

    s.onmouseenter = () => clearInterval(timer);
    s.onmouseleave = play;

    go(0);
    play();
})();

/* Change photos */
(() => {
    const picker = document.createElement("input");
    picker.type = "file";
    picker.accept = "image/*";

    const toggle = $("#editToggle");
    const reset = $("#editReset");

    let target = null;

    toggle.onclick = () => {
        const on = document.body.classList.toggle("editing");

        toggle.textContent = on ? "Done" : "Change photos";
        reset.hidden = !on;

        if (on) toast("Click any photo to replace it");
    };

    document.addEventListener("click", e => {
        if (
            !document.body.classList.contains("editing") ||
            e.target.closest("#editBar,.sl,.dots,.wish,.add,#nav,#cartDrawer,#cartBackdrop")
        ) return;

        const box = e.target.closest(".cat,.pimg,.insta a,.slider,.custom-img");
        if (!box) return;

        e.preventDefault();
        e.stopPropagation();

        target = box.querySelector("img.on") || box.querySelector("img");

        picker.value = "";
        picker.click();
    }, true);

    picker.onchange = () => {
        const f = picker.files[0];

        if (!f || !target) return;

        const url = URL.createObjectURL(f);
        const im = new Image();

        im.onload = () => {
            const s = Math.min(1, 1000 / Math.max(im.width, im.height));
            const c = document.createElement("canvas");

            c.width = im.width * s;
            c.height = im.height * s;

            c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);

            const data = c.toDataURL("image/jpeg", .82);

            target.src = data;
            URL.revokeObjectURL(url);

            try {
                localStorage.setItem(
                    "hb:" + (target.dataset.file || target.dataset.img),
                    data
                );
                toast("Photo changed and saved");
            } catch (e) {
                toast("Photo changed (too large to save)");
            }
        };

        im.onerror = () => toast("Could not read that file");
        im.src = url;
    };

    reset.onclick = () => {
        try {
            Object.keys(localStorage)
                .filter(k => k.startsWith("hb:"))
                .forEach(k => localStorage.removeItem(k));
        } catch (e) {}

        location.reload();
    };
})();
