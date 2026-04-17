console.log("ADMIN JS LOADED");
const db = window.db;

if (!db) {
    alert("❌ Supabase not initialized. Check main.js");
}
console.log("DB:", db);
// ================= AUTH =================
const currentUser = checkAuth('admin');
if (!currentUser) window.location.href = 'index.html';

// ================= STATE =================
let products = [];
let cashiers = [];
let transactions = [];
let settings = {
    storeName: 'ELTECH Electronics',
    taxRate: 16,
    currency: 'KSh'
};

// ================= INIT =================
document.addEventListener("DOMContentLoaded", async () => {
    displayUserInfo();
    await loadAllData();
    loadSalesChart();
    loadSales();
loadCashiersDropdown();
});

// ================= LOAD ALL =================
async function loadAllData() {
    await loadProducts();
    await loadCashiers();
    await loadTransactions();
    updateDashboardStats();
}

// ================= USER =================
function displayUserInfo() {
    const el = document.getElementById('userInfo');
    if (!el) return;

    el.innerHTML = `
        <div class="user-avatar">${currentUser.name.charAt(0)}</div>
        <div>
            <h4>${currentUser.name}</h4>
            <p>Administrator</p>
        </div>
    `;
}

// ================= TAB =================
function switchTab(tab, el) {
    try {
        // Hide all tabs
        document.querySelectorAll('.tab-content').forEach(t => {
            t.style.display = 'none';
        });

        // Show selected tab
        const target = document.getElementById(tab + 'Tab');
        if (!target) {
            console.error("Tab not found:", tab + 'Tab');
            return;
        }
        target.style.display = 'block';

        // Update active nav
        document.querySelectorAll('.nav-item').forEach(n => {
            n.classList.remove('active');
        });

        if (el) el.classList.add('active');

        // ================= LOAD DATA =================
        if (tab === 'products') loadProductsTable();
        if (tab === 'cashiers') loadCashiersTable();
        if (tab === 'sales') loadSales();

        // ✅ NEW: LOAD SALES SUMMARY
        if (tab === 'salesSummary') loadSalesSummary();

    } catch (err) {
        console.error("TAB SWITCH ERROR:", err);
    }
}

// ================= LOAD DATA =================
async function loadProducts() {
    const { data, error } = await db.from('products').select('*');

    if (error) {
        console.error("PRODUCT LOAD ERROR:", error);
        return;
    }

    products = data;
}

async function loadCashiers() {
    const { data, error } = await db.from('cashiers').select('*');
    if (!error) cashiers = data;
}

async function loadTransactions() {
    const { data, error } = await db.from('transactions').select('*');
    if (error) {
    console.error("Transactions error:", error);
    return;
}
transactions = data || [];
}

// ================= DASHBOARD =================
function updateDashboardStats() {
    let totalSales = 0;

    transactions.forEach(t => totalSales += t.total || 0);

    setText('todaySales', formatCurrency(totalSales));
    setText('transactionsCount', transactions.length);
    const counts = {};

transactions.forEach(t => {
    t.items?.forEach(i => {
        counts[i.name] = (counts[i.name] || 0) + i.quantity;
    });
});

const top = Object.entries(counts).sort((a,b)=>b[1]-a[1])[0];

setText('topProduct', top ? top[0] : '-');
}

// ================= PRODUCTS =================
function loadProductsTable() {
    const tbody = document.querySelector('#productsTable tbody');
    if (!tbody) return;

    tbody.innerHTML = products.map(p => `
        <tr>
            <td>${p.id}</td>
            <td>${p.name}</td>
            <td>${p.stock}</td>
            <td>${formatCurrency(p.buying_price || 0)}</td>
            <td>${formatCurrency(p.selling_price || 0)}</td>
            <td>
                <button onclick="openProductModal('${p.id}')">Edit</button>
                <button onclick="deleteProduct('${p.id}')">Delete</button>
            </td>
        </tr>
    `).join('');
}

async function deleteProduct(id) {
    if (!id) return;

    if (!confirm("Delete this product?")) return;

    await db.from('products').delete().eq('id', id);
    await loadProducts();
    loadProductsTable();
}
// ================= CASHIERS =================
function loadCashiersTable() {
    const tbody = document.querySelector('#cashiersTable tbody');
    if (!tbody) return;

    tbody.innerHTML = cashiers.map(c => `
        <tr>
            <td>${c.id}</td>
            <td>${c.name}</td>
            <td>${c.email}</td>
            <td>
                <button onclick="deleteCashier('${c.id}')">Delete</button>
            </td>
        </tr>
    `).join('');
}

async function deleteCashier(id) {
    if (!confirm("Remove cashier?")) return;

    console.log("Deleting cashier:", id);

    const { error } = await db
        .from('cashiers')
        .delete()
        .eq('id', id);

    if (error) {
        console.error("DELETE ERROR:", error);
        alert("❌ " + error.message);
        return;
    }

    // ✅ update UI ONLY after success
    cashiers = cashiers.filter(c => c.id !== id);
    loadCashiersTable();

    alert("✅ Cashier deleted");
}
db.channel('cashiers-changes')
.on(
    'postgres_changes',
    { event: '*', schema: 'public', table: 'cashiers' },
    payload => {

        console.log("Realtime change:", payload);

        if (payload.eventType === 'DELETE') {
            cashiers = cashiers.filter(c => c.id !== payload.old.id);
        }

        if (payload.eventType === 'INSERT') {
            cashiers.push(payload.new);
        }

        if (payload.eventType === 'UPDATE') {
            cashiers = cashiers.map(c =>
                c.id === payload.new.id ? payload.new : c
            );
        }

        loadCashiersTable();
    }
)
.subscribe();
// ================= ADD CASHIER =================
async function saveCashier() {
    const name = document.getElementById('cashierName').value;
    const email = document.getElementById('cashierEmail').value;
    const phone = document.getElementById('cashierPhone').value;

    if (!name || !email || !phone) {
        alert("Fill all fields");
        return;
    }

    await db.from('cashiers').insert([{ name, email, phone }]);

    closeCashierModal();
    await loadCashiers();
    loadCashiersTable();
}

// ================= PRODUCT SAVE =================
// ================= PRODUCT SAVE =================
async function saveProduct() {
    const id = document.getElementById('productId').value;
    const name = document.getElementById('productName').value;
    const buying = Number(document.getElementById('buyingPrice').value);
    const selling = Number(document.getElementById('sellingPrice').value);
    const stock = Number(document.getElementById('productStock').value);

    if (!name || !buying || !selling || !stock) {
        alert("Fill all fields");
        return;
    }

   if (id) {
    const { error } = await db
        .from('products')
        .update({
            name,
            buying_price: buying,
            selling_price: selling,
            stock
        })
        .eq('id', id);

    if (error) {
        console.error(error);
        return;
    }

} else {
    const { error } = await db
        .from('products')
        .insert([{
            name,
            buying_price: buying,
            selling_price: selling,
            stock
        }]);

    if (error) {
        console.error(error);
        return;
    }
}
console.log("Saving to Supabase...");
    closeProductModal();
    await loadProducts();
    loadProductsTable();
}
function toggleTheme() {
    document.body.classList.toggle("dark-mode");
}
// ================= UTIL =================
function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
}

function formatCurrency(amount) {
    return "KSh " + Number(amount).toLocaleString();
}

// ================= MODALS =================
function openProductModal(id = null) {
    document.getElementById('productModal').style.display = 'flex';

    if (id) {
        const product = products.find(p => p.id == id);

        if (!product) {
            console.error("Product not found:", id);
            return;
        }

        document.getElementById('modalTitle').textContent = "Edit Product";
        document.getElementById('productId').value = product.id;
        document.getElementById('productName').value = product.name;
        document.getElementById('buyingPrice').value = product.buying_price;
        document.getElementById('sellingPrice').value = product.selling_price;
        document.getElementById('productStock').value = product.stock;

    } else {
        document.getElementById('modalTitle').textContent = "Add Product";

        document.getElementById('productId').value = "";
        document.getElementById('productName').value = "";
        document.getElementById('buyingPrice').value = "";
        document.getElementById('sellingPrice').value = "";
        document.getElementById('productStock').value = "";
    }
}
function closeProductModal() {
    document.getElementById('productModal').style.display = 'none';
}
function openCashierModal() {
    document.getElementById('cashierModal').style.display = 'flex';
}
function closeCashierModal() {
    document.getElementById('cashierModal').style.display = 'none';
}

// ================= CHART =================
function loadSalesChart() {
    const ctx = document.getElementById('salesChart');
    if (!ctx) return;

    new Chart(ctx, {
        type: 'line',
        data: {
            labels: ['Mon','Tue','Wed','Thu','Fri'],
            datasets: [{
                label: 'Sales',
                data: [100,200,150,300,250]
            }]
        }
    });
}
async function loadSales() {
    const period = document.getElementById('filterPeriod').value;
    const cashier = document.getElementById('filterCashier').value;

    let query = db.from('transactions').select('*');

    // FILTER BY CASHIER
    if (cashier) {
        query = query.eq('cashier_name', cashier);
    }

    const { data, error } = await query;

    if (error) {
        console.error(error);
        return;
    }


updateSalesSummary(data, period);
    const now = new Date();

    const filtered = data.filter(sale => {
    const date = new Date(sale.created_at);

    if (period === "today") {
        return date.toDateString() === now.toDateString();
    }

    if (period === "week") {
        const weekAgo = new Date();
        weekAgo.setDate(now.getDate() - 7);
        return date >= weekAgo && date <= now;
    }

    if (period === "month") {
        return date.getMonth() === now.getMonth() &&
               date.getFullYear() === now.getFullYear();
    }

    if (period === "year") {
        return date.getFullYear() === now.getFullYear();
    }

    return true;
});

    renderSales(filtered);
}
async function loadCashiersDropdown() {
    const { data, error } = await db.from('cashiers').select('*');

if (error) {
    console.error("Cashiers load error:", error);
    return;
}

    const select = document.getElementById('filterCashier');

    select.innerHTML = `<option value="">All Cashiers</option>` +
    data.map(c => `<option value="${c.name}">${c.name}</option>`).join('');
}
function renderSales(data) {
    const tbody = document.querySelector('#salesTable tbody');
    if (!tbody) return;

    if (!data || !data.length) {
        tbody.innerHTML = `<tr><td colspan="8">No sales found</td></tr>`;
        document.getElementById('salesSummary').innerHTML = "";
        return;
    }

    let totalSales = 0;
    let totalProfit = 0;

    let mpesa = 0, cash = 0, bank = 0, debt = 0;

    tbody.innerHTML = data.map(sale => {

        // ✅ SAFE ITEMS ARRAY
        const items = Array.isArray(sale.items) ? sale.items : [];

        // ✅ PROFIT CALCULATION (SAFE)
        const profit = items.reduce((sum, item) => {
            const selling = Number(item.price) || 0;
            const buying = Number(item.buying_price) || 0;
            const qty = Number(item.quantity) || 0;

            return sum + ((selling - buying) * qty);
        }, 0);

        // ✅ TOTALS
        totalSales += Number(sale.total) || 0;
        totalProfit += profit;

        // ✅ PAYMENT SPLIT
        switch (sale.payment_method) {
            case "mpesa": mpesa += sale.total || 0; break;
            case "cash": cash += sale.total || 0; break;
            case "bank": bank += sale.total || 0; break;
            case "debt": debt += sale.total || 0; break;
        }

        // ✅ REAL LOCAL TIME (KENYA)
        const date = new Date(sale.created_at).toLocaleString('en-KE', {
            timeZone: 'Africa/Nairobi',
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });

        return `
        <tr>
            <td>${date}</td>
            <td>${sale.cashier_name || '-'}</td>
            <td>${items.length} items</td>
            <td>${formatCurrency(sale.subtotal)}</td>
            <td>${formatCurrency(sale.tax)}</td>
            <td>${formatCurrency(sale.total)}</td>
            <td>${sale.payment_method || '-'}</td>
            <td>${formatCurrency(profit)}</td>
        </tr>
        `;
    }).join('');

    // ✅ PROFESSIONAL SUMMARY UI
    document.getElementById('salesSummary').innerHTML = `
    <div class="sales-summary-grid">

        <div class="summary-card">
            <p>Total Sales</p>
            <h3>${formatCurrency(totalSales)}</h3>
        </div>

        <div class="summary-card">
            <p>Total Profit</p>
            <h3>${formatCurrency(totalProfit)}</h3>
        </div>

        <div class="summary-card">
            <p>Mpesa</p>
            <h3>${formatCurrency(mpesa)}</h3>
        </div>

        <div class="summary-card">
            <p>Cash</p>
            <h3>${formatCurrency(cash)}</h3>
        </div>

        <div class="summary-card">
            <p>Bank</p>
            <h3>${formatCurrency(bank)}</h3>
        </div>

        <div class="summary-card">
            <p>Debt</p>
            <h3>${formatCurrency(debt)}</h3>
        </div>

    </div>
    `;
}
function printSales() {
    const content = document.getElementById('salesTable').outerHTML;
    const summary = document.getElementById('salesSummary').innerHTML;

    const win = window.open('', '', 'width=900,height=700');
    win.document.write(`
        <html>
        <head>
            <title>Sales Report</title>
            <style>
                body { font-family: Poppins; }
                table { width:100%; border-collapse: collapse; }
                th, td { border:1px solid #ddd; padding:8px; text-align:left; }
            </style>
        </head>
        <body>
            <h2>ELTECH Sales Report</h2>
            ${content}
            <br>
            <div>${summary}</div>
        </body>
        </html>
    `);

    win.document.close();
    win.print();
}
function startLiveClock() {
    const clockEl = document.getElementById('liveClock');
    if (!clockEl) return;

    setInterval(() => {
        const now = new Date();

        const kenyaTime = now.toLocaleString('en-KE', {
            timeZone: 'Africa/Nairobi',
            hour12: false,
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });

        clockEl.textContent = kenyaTime;
    }, 1000); // updates every second
}
function updateSalesSummary(data, filter = "") {

    let totalSales = 0;
    let totalProfit = 0;
    let mpesa = 0;
    let cash = 0;
    let bank = 0;
    let debt = 0;

    const now = new Date();

    const filtered = data.filter(sale => {
        const saleDate = new Date(sale.created_at);

        if (filter === "today") {
            return saleDate.toDateString() === now.toDateString();
        }

        if (filter === "week") {
            const diff = (now - saleDate) / (1000 * 60 * 60 * 24);
            return diff <= 7;
        }

        if (filter === "month") {
            return saleDate.getMonth() === now.getMonth() &&
                   saleDate.getFullYear() === now.getFullYear();
        }

        if (filter === "year") {
            return saleDate.getFullYear() === now.getFullYear();
        }

        return true;
    });

    filtered.forEach(sale => {
        const total = Number(sale.total || 0);
        totalSales += total;

        // ✅ PROFIT CALCULATION
        if (sale.items && Array.isArray(sale.items)) {
            sale.items.forEach(item => {
                const selling = Number(item.price) || 0;
const buying = Number(item.buying_price) || 0;
const qty = Number(item.quantity) || 0;

const profit = (selling - buying) * qty;
                totalProfit += profit;
            });
        }

        // ✅ PAYMENT METHODS
        const method = (sale.payment_method || "").toLowerCase();

        if (method.includes("mpesa")) mpesa += total;
        else if (method.includes("cash")) cash += total;
        else if (method.includes("bank")) bank += total;
        else if (method.includes("debt")) debt += total;
    });

    // ✅ UPDATE UI
    document.getElementById('sumTotalSales').textContent = formatCurrency(totalSales);
    document.getElementById('sumProfit').textContent = formatCurrency(totalProfit);
    document.getElementById('sumMpesa').textContent = formatCurrency(mpesa);
    document.getElementById('sumCash').textContent = formatCurrency(cash);
    document.getElementById('sumBank').textContent = formatCurrency(bank);
    document.getElementById('sumDebt').textContent = formatCurrency(debt);
}
async function loadSalesSummary() {
    try {
        const { data, error } = await db.from('transactions').select('*');

        if (error) throw error;

        const period = document.getElementById('summaryPeriod').value;

        updateSalesSummary(data, period);

    } catch (err) {
        console.error("SUMMARY ERROR:", err);
    }
}
// ================= CHANGE PASSWORD (PROMPT VERSION) =================
async function changeAdminPassword() {
    const newPassword = prompt("Enter new password:");

    if (!newPassword || !isStrongPassword(newPassword)) {
        alert("❌ Password must have:\n- 8+ characters\n- Uppercase\n- Lowercase\n- Number\n- Special character");
        return;
    }

    const { error } = await db.auth.updateUser({
        password: newPassword
    });

    if (error) {
        alert("❌ Error: " + error.message);
        console.error(error);
        return;
    }

    alert("✅ Password updated successfully");
}


// ================= MODAL =================
function openAdminModal() {
    document.getElementById('adminModal').style.display = 'flex';
}

function closeAdminModal() {
    document.getElementById('adminModal').style.display = 'none';
}


// ================= PASSWORD VALIDATION =================
function isStrongPassword(password) {
    return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/.test(password);
}


// ================= UPDATE ADMIN =================
async function updateAdminAccount() {
    const username = document.getElementById('adminUsername').value;
    const email = document.getElementById('adminEmail').value;
    const newPassword = document.getElementById('adminPassword').value;

    if (!username || !email) {
        alert("Username and Email required");
        return;
    }

    // ✅ PASSWORD VALIDATION
    if (newPassword && !isStrongPassword(newPassword)) {
        alert("❌ Password must have:\n- 8+ characters\n- Uppercase\n- Lowercase\n- Number\n- Special character");
        return;
    }

    try {
        // ================= UPDATE AUTH =================
        const { error: authError } = await db.auth.updateUser({
            email: email,
            ...(newPassword && { password: newPassword })
        });

        if (authError) {
            alert("❌ " + authError.message);
            return;
        }

        // ================= UPDATE TABLE =================
        const { error } = await db
            .from('admins')
            .update({
                name: username,
                email: email
            })
            .eq('id', currentUser.id);

        if (error) throw error;

        alert("✅ Admin updated successfully");
        closeAdminModal();

    } catch (err) {
        console.error(err);
        alert("❌ Failed to update admin");
    }
}
window.switchTab = switchTab;
window.openProductModal = openProductModal;
window.deleteProduct = deleteProduct;
window.openCashierModal = openCashierModal;
window.closeCashierModal = closeCashierModal;
window.saveProduct = saveProduct;
window.saveCashier = saveCashier;
window.toggleTheme = toggleTheme;
