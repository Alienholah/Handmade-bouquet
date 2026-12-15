/* ============================================================
   Handmade Bouquet — Admin Dashboard
   Talks to the backend API. The server checks the admin
   session cookie on every /api/admin/* request, so customers
   can never load this data even if they open the page.
   ============================================================ */
const $ = (s, c = document) => c.querySelector(s);
const fmt = n => "Rs. " + Number(n || 0).toLocaleString("en-IN");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function toast(msg) {
    const t = $("#adminToast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.remove("show"), 2500);
}

async function api(path, options = {}) {
    const res = await fetch(path, {
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", ...(options.headers || {}) },
        ...options
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Request failed (" + res.status + ")");
    return data;
}

function showLogin(message) {
    $("#adminDashboard").hidden = true;
    $("#adminLoginView").hidden = false;
    if (message) {
        const m = $("#adminLoginMsg");
        m.textContent = message;
        m.className = "admin-msg";
        m.hidden = false;
    }
}

function showDashboard(user) {
    $("#adminLoginView").hidden = true;
    $("#adminDashboard").hidden = false;
    $("#adminWho").textContent = user.name + " (" + user.email + ")";
    loadAll();
}

/* Password visibility on the login form */
$("#adminPwToggle")?.addEventListener("click", function () {
    const input = $("#adminPassword");
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    this.textContent = show ? "🙈" : "👁";
    this.setAttribute("aria-label", show ? "Hide password" : "Show password");
});

/* Admin login */
$("#adminLoginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = $("#adminLoginMsg");
    msg.hidden = true;
    const email = $("#adminEmail").value.trim();
    const password = $("#adminPassword").value;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = "Please enter a valid email address."; msg.hidden = false; return; }
    if (!password) { msg.textContent = "Please enter your password."; msg.hidden = false; return; }

    try {
        const data = await api("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({ email, password })
        });
        if (data.user.role !== "admin") {
            await api("/api/auth/logout", { method: "POST", body: "{}" });
            msg.textContent = "Access denied. This account is not an admin account.";
            msg.hidden = false;
            return;
        }
        showDashboard(data.user);
        toast("Welcome, Admin");
    } catch (err) {
        msg.textContent = /Failed to fetch|NetworkError/i.test(err.message)
            ? "Cannot connect to the backend server. Start it with: cd backend && npm start"
            : err.message;
        msg.hidden = false;
    }
});

/* Logout */
$("#adminLogoutBtn").addEventListener("click", async () => {
    try { await api("/api/auth/logout", { method: "POST", body: "{}" }); } catch (e) {}
    $("#adminPassword").value = "";
    showLogin("You have been logged out.");
});

/* ------------------------------------------------------------
   Load dashboard data
   ------------------------------------------------------------ */
async function loadAll() {
    await Promise.allSettled([loadStats(), loadOrders(), loadProducts(), loadUsers()]);
}

async function loadStats() {
    try {
        const { stats } = await api("/api/admin/stats");
        $("#statOrders").textContent = stats.totalOrders;
        $("#statRevenue").textContent = fmt(stats.revenue);
        $("#statPending").textContent = stats.pendingOrders;
        $("#statCustomers").textContent = stats.customers;
    } catch (e) { toast(e.message); }
}

async function loadOrders() {
    const body = $("#ordersBody");
    try {
        const { orders } = await api("/api/admin/orders");
        if (!orders.length) {
            body.innerHTML = '<tr><td colspan="7">No orders yet. Orders from checkout will appear here.</td></tr>';
            return;
        }
        body.innerHTML = orders.map(o => {
            const d = new Date(o.createdAt);
            const items = o.items.map(i => esc(i.name) + " ×" + i.qty).join("<br>");
            const meta = esc(o.customer.name) + "<br><span class='order-meta'>" +
                esc(o.customer.phone) + " · " + esc(o.customer.email) + "<br>" +
                esc(o.city) + " · " + esc(o.date || "") + " " + esc(o.time || "") + "</span>";
            return `<tr data-order="${esc(o.id)}">
                <td><strong>${esc(o.id)}</strong><br><span class="order-meta">${d.toLocaleString()}</span></td>
                <td>${meta}</td>
                <td class="order-items">${items}</td>
                <td><strong>${fmt(o.total)}</strong><br><span class="order-meta">Delivery ${o.delivery === 0 ? "Free" : fmt(o.delivery)}${o.discount ? " · Discount −" + fmt(o.discount) : ""}</span></td>
                <td>${esc(o.payment)}</td>
                <td>
                    <span class="status-pill status-${esc(o.status)}">${esc(o.status)}</span><br>
                    <select class="status-select" aria-label="Order status">
                        ${["Pending", "Confirmed", "Delivered", "Cancelled"].map(s =>
                            `<option ${s === o.status ? "selected" : ""}>${s}</option>`).join("")}
                    </select>
                </td>
                <td><button type="button" class="btn btn-sm danger delete-order">Delete</button></td>
            </tr>`;
        }).join("");
    } catch (e) {
        body.innerHTML = `<tr><td colspan="7">${esc(e.message)}</td></tr>`;
    }
}

$("#ordersBody").addEventListener("change", async (e) => {
    const sel = e.target.closest(".status-select");
    if (!sel) return;
    const id = e.target.closest("tr").dataset.order;
    try {
        await api("/api/admin/orders/" + encodeURIComponent(id), {
            method: "PATCH",
            body: JSON.stringify({ status: sel.value })
        });
        toast("Order " + id + " → " + sel.value);
        loadStats();
        loadOrders();
    } catch (err) { toast(err.message); }
});

$("#ordersBody").addEventListener("click", async (e) => {
    const btn = e.target.closest(".delete-order");
    if (!btn) return;
    const id = e.target.closest("tr").dataset.order;
    if (!confirm("Delete order " + id + "?")) return;
    try {
        await api("/api/admin/orders/" + encodeURIComponent(id), { method: "DELETE" });
        toast("Order deleted");
        loadAll();
    } catch (err) { toast(err.message); }
});

$("#refreshOrdersBtn").addEventListener("click", loadAll);

/* ------------------------------------------------------------
   Products
   ------------------------------------------------------------ */
let editingId = null;

async function loadProducts() {
    const body = $("#productsBody");
    try {
        const { products } = await api("/api/products");
        if (!products.length) {
            body.innerHTML = '<tr><td colspan="6">No products yet. Add one above.</td></tr>';
            return;
        }
        body.innerHTML = products.map(p => `<tr data-id="${esc(p._id)}">
            <td><strong>${esc(p.name)}</strong></td>
            <td>${esc(p.category)}</td>
            <td>${fmt(p.price)}</td>
            <td>${esc(p.image)}</td>
            <td>${esc(p.badge || "—")}</td>
            <td>
                <button type="button" class="btn btn-sm ghost edit-product">Edit</button>
                <button type="button" class="btn btn-sm danger delete-product">Delete</button>
            </td>
        </tr>`).join("");
    } catch (e) {
        body.innerHTML = `<tr><td colspan="6">${esc(e.message)}</td></tr>`;
    }
}

function resetProductForm() {
    editingId = null;
    $("#prodId").value = "";
    ["prodName", "prodPrice", "prodImage", "prodBadge"].forEach(id => { $("#" + id).value = ""; });
    $("#prodSubmitBtn").textContent = "Add Product";
    $("#prodCancelBtn").hidden = true;
}

$("#prodCancelBtn").addEventListener("click", resetProductForm);

$("#productForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = $("#productMsg");
    msg.hidden = true;

    const payload = {
        name: $("#prodName").value.trim(),
        price: Number($("#prodPrice").value),
        category: $("#prodCategory").value,
        image: $("#prodImage").value.trim(),
        badge: $("#prodBadge").value.trim()
    };

    try {
        if (editingId) {
            await api("/api/admin/products/" + encodeURIComponent(editingId), {
                method: "PUT",
                body: JSON.stringify(payload)
            });
            toast("Product updated. The shop page will show it on refresh.");
        } else {
            await api("/api/admin/products", {
                method: "POST",
                body: JSON.stringify(payload)
            });
            toast("Product added.");
        }
        resetProductForm();
        loadProducts();
        loadStats();
    } catch (err) {
        msg.textContent = err.message;
        msg.className = "admin-msg";
        msg.hidden = false;
    }
});

$("#productsBody").addEventListener("click", async (e) => {
    const row = e.target.closest("tr[data-id]");
    if (!row) return;
    const id = row.dataset.id;

    if (e.target.closest(".edit-product")) {
        const { products } = await api("/api/products");
        const p = products.find(x => x._id === id);
        if (!p) return;
        editingId = id;
        $("#prodId").value = id;
        $("#prodName").value = p.name;
        $("#prodPrice").value = p.price;
        $("#prodCategory").value = p.category;
        $("#prodImage").value = p.image;
        $("#prodBadge").value = p.badge || "";
        $("#prodSubmitBtn").textContent = "Save Changes";
        $("#prodCancelBtn").hidden = false;
        $("#prodName").focus();
        return;
    }

    if (e.target.closest(".delete-product")) {
        if (!confirm("Delete this product from the shop?")) return;
        try {
            await api("/api/admin/products/" + encodeURIComponent(id), { method: "DELETE" });
            toast("Product deleted");
            if (editingId === id) resetProductForm();
            loadProducts();
            loadStats();
        } catch (err) { toast(err.message); }
    }
});

/* ------------------------------------------------------------
   Customers
   ------------------------------------------------------------ */
async function loadUsers() {
    const body = $("#usersBody");
    try {
        const { users } = await api("/api/admin/users");
        if (!users.length) {
            body.innerHTML = '<tr><td colspan="5">No accounts yet.</td></tr>';
            return;
        }
        body.innerHTML = users.map(u => `<tr>
            <td>${esc(u.name)}</td>
            <td>${esc(u.email)}</td>
            <td>${esc(u.phone || "—")}</td>
            <td>${esc(u.role)}</td>
            <td>${esc(new Date(u.createdAt).toLocaleDateString())}</td>
        </tr>`).join("");
    } catch (e) {
        body.innerHTML = `<tr><td colspan="5">${esc(e.message)}</td></tr>`;
    }
}

/* ------------------------------------------------------------
   On load: if an admin session already exists, go straight
   to the dashboard. Customers logged in elsewhere are denied.
   ------------------------------------------------------------ */
(async function init() {
    try {
        const { user } = await api("/api/auth/me");
        if (user.role === "admin") {
            showDashboard(user);
        } else {
            showLogin("You are logged in as a customer. This dashboard is for the admin account only.");
        }
    } catch (e) {
        showLogin();
    }
})();
