// ============================================
// ELTECH POS - Cashier Dashboard (PRO FIXED)
// ============================================
let currentSalesFilter = "today";

const database = window.db;

if (!database || typeof database.from !== "function") {
    console.error("Supabase not initialized correctly:", database);
    alert("❌ Database connection error");
}
// ✅ AUTH
const currentUser = checkAuth('cashier');
if (!currentUser) window.location.href = 'index.html';

// ✅ STATE
let products = [];
let settings = JSON.parse(localStorage.getItem('eltech_settings')) || {};
let selectedItems = [];
let currentTotal = 0;
let selectedProduct = null;

// ================= TOAST =================
function showToast(message, type = "success") {
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.innerText = message;

    document.body.appendChild(toast);

    setTimeout(() => toast.classList.add("show"), 100);
    setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// ================= USER =================
function displayUserInfo() {
    const el = document.getElementById('userInfo');
    if (!el) return;

    el.innerHTML = `
        <div class="user-avatar">${currentUser.name.charAt(0)}</div>
        <div>
            <h4>${currentUser.name}</h4>
            <p>Cashier</p>
        </div>
    `;
}

// ================= LOAD PRODUCTS =================
async function loadProducts() {
    try {
        const { data, error } = await database.from('products').select('*');

        console.log("PRODUCTS FROM DB:", data); // ✅ ADD THIS

        if (error) throw error;

        products = data || [];
        renderProducts(products);

    } catch (err) {
        console.error("LOAD PRODUCTS ERROR:", err);
        showToast("Failed to load products", "error");
    }
}
// ================= RENDER PRODUCTS =================
function renderProducts(list) {
    const tbody = document.getElementById('productsTableBody');
    if (!tbody) return;

    if (!list.length) {
        tbody.innerHTML = `<tr><td colspan="6">No products found</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map(p => `
<tr>
    <td>${p.category || p.name}</td>
    <td>${p.subcategory || '-'}</td>
    <td>ELTECH (Kutus)</td>

    <td>
        <span class="${p.stock <= 5 ? 'stock-low' : 'stock-ok'}">
            ${p.stock} in stock
        </span>
    </td>

    <td>${formatCurrency(p.selling_price)}</td>

    <td class="action-buttons">
        <button class="btn-sell" onclick="openSellModal('${p.id}')">Sell</button>
    </td>
</tr>
`).join('');
}

async function sellProduct(id) {
    const priceInput = document.getElementById(`price-${id}`);
    const price = Number(priceInput.value);

    if (!price || price <= 0) {
        alert("Invalid price");
        return;
    }

    const product = products.find(p => p.id == id);

    if (!product) return;

    if (product.stock <= 0) {
        alert("Out of stock");
        return;
    }

    // Reduce stock
    await db.from('products')
        .update({ stock: product.stock - 1 })
        .eq('id', id);

    // Record transaction
    await db.from('transactions').insert([{
        product_id: id,
        total: price,
        profit: price - product.buying_price
    }]);

    alert("Sold!");

    await loadProducts();
    loadProductsTable();
}
function toggleDebtFields() {
    const method = document.getElementById('paymentMethod').value;
    const debtBox = document.getElementById('debtFields');

    debtBox.style.display = method === 'debt' ? 'block' : 'none';
}
async function confirmSell() {
    const qty = Number(document.getElementById('sellQty').value);
    const price = Number(document.getElementById('sellPrice').value);
    const method = document.getElementById('paymentMethod').value;

    if (!qty || qty <= 0) return showToast("Invalid quantity", "error");
    if (!price || price <= 0) return showToast("Invalid price", "error");
    if (!method) return showToast("Select payment method", "error");

    if (qty > selectedProduct.stock) {
        return showToast("Not enough stock", "error");
    }

  const subtotal = qty * price;
const tax = 0; // or your tax logic
const total = subtotal + tax;

const { error } = await database.from('transactions').insert([{
    cashier_name: currentUser.name,

    items: [
    {
        name: selectedProduct.name,
        quantity: qty,
        price: price,
        buying_price: selectedProduct.buying_price // ✅ ADD THIS
    }
],

    subtotal: subtotal,
    tax: tax,
    total: total,
    payment_method: method
}]);
    if (error) {
        console.error(error);
        return showToast("Error saving sale", "error");
    }

    await database
    .from('products')
    .update({ stock: selectedProduct.stock - qty })
    .eq('id', selectedProduct.id);
    showToast("Sale complete");

    closeSellModal();
    loadProducts();
    loadMySales(); // ✅ refresh sales
}
// ================= SEARCH =================
function searchPOSProducts() {
    const val = document.getElementById('posProductSearch').value.toLowerCase();

    const filtered = products.filter(p =>
        p.stock > 0 &&
        p.name.toLowerCase().includes(val)
    );

    renderProducts(filtered);
}

// ================= SELL MODAL =================
function openSellModal(id) {
    selectedProduct = products.find(p => p.id == id);
    if (!selectedProduct) return;

    document.getElementById('sellProductName').textContent = selectedProduct.name;
    document.getElementById('sellPrice').value = selectedProduct.selling_price || 0;
    document.getElementById('sellQty').value = 1;

    document.getElementById('sellModal').classList.add('active'); // ✅ correct
}

function closeSellModal() {
    document.getElementById('sellModal').classList.remove('active');
}

// ================= ADD TO CART =================
function addToCart() {
    const qty = Number(document.getElementById('sellQty').value);
    const price = Number(document.getElementById('sellPrice').value);

    if (!qty || qty <= 0) return showToast("Invalid quantity", "error");

    if (qty > selectedProduct.stock) {
        return showToast("Not enough stock", "error");
    }

    const existing = selectedItems.find(i => i.id == selectedProduct.id);
if (existing) {
    existing.quantity += qty;
    existing.price = existing.price || selectedProduct.selling_price;
    existing.buying_price = selectedProduct.buying_price;
} else {
 selectedItems.push({
    id: selectedProduct.id,
    name: selectedProduct.name,
    price: price || selectedProduct.selling_price, // ✅ FIXED
    buying_price: selectedProduct.buying_price,     // ✅ already correct
    quantity: qty,
    maxStock: selectedProduct.stock
});
    }

    updateCart();
    closeSellModal();
    showToast("Added to cart");
}

// ================= CART =================
function updateCart() {
    const container = document.getElementById('selectedItemsList');
    let subtotal = 0;

    if (!selectedItems.length) {
        container.innerHTML = `<p>No items</p>`;
        document.getElementById('cartSubtotal').textContent = formatCurrency(0);
        document.getElementById('cartTax').textContent = formatCurrency(0);
        document.getElementById('cartTotal').textContent = formatCurrency(0);
        return;
    }

    container.innerHTML = selectedItems.map((item, i) => {
        const total = item.price * item.quantity;
        subtotal += total;

        return `
        <div class="selected-item-row">
            <div>
                <h4>${item.name}</h4>
                <p>${formatCurrency(item.price)}</p>
            </div>

            <div>
                <button onclick="updateItemQuantity(${i}, -1)">-</button>
                ${item.quantity}
                <button onclick="updateItemQuantity(${i}, 1)">+</button>
                <strong>${formatCurrency(total)}</strong>
                <button onclick="removeItem(${i})">×</button>
            </div>
        </div>`;
    }).join('');

    const tax = subtotal * ((settings.taxRate || 0) / 100);
    currentTotal = subtotal + tax;

    document.getElementById('cartSubtotal').textContent = formatCurrency(subtotal);
    document.getElementById('cartTax').textContent = formatCurrency(tax);
    document.getElementById('cartTotal').textContent = formatCurrency(currentTotal);
}

// ================= CART ACTIONS =================
function updateItemQuantity(i, change) {
    const item = selectedItems[i];
    const newQty = item.quantity + change;

    if (newQty >= 1 && newQty <= item.maxStock) {
        item.quantity = newQty;
        updateCart();
    }
}

function removeItem(i) {
    selectedItems.splice(i, 1);
    updateCart();
}

// ================= CHECKOUT =================
function openCheckoutModal() {
    if (!selectedItems.length) return showToast("Cart empty", "error");

    document.getElementById('checkoutTotal').textContent = formatCurrency(currentTotal);
    document.getElementById('checkoutModal').classList.add('active');
}

function closeCheckoutModal() {
    document.getElementById('checkoutModal').classList.remove('active');
}

// ================= PROCESS SALE =================
async function processCheckout() {

    const method = document.getElementById('paymentMethod').value;
    const ref = document.getElementById('paymentReference').value;

    if (!method) return showToast("Select payment", "error");

    const subtotal = selectedItems.reduce((s, i) => s + i.price * i.quantity, 0);
    const tax = subtotal * ((settings.taxRate || 0) / 100);
    const total = subtotal + tax;

    const receiptNumber = "INV-" + Date.now();

    const now = new Date();

// Convert to Kenya time (+3 hours)
const kenyaDate = new Date(now.getTime() + (3 * 60 * 60 * 1000));

const { error } = await database.from('transactions').insert([{
    receipt_number: receiptNumber,
    cashier_name: currentUser.name,
    items: selectedItems.map(item => ({
        name: item.name,
        quantity: item.quantity,
        price: item.price,
        buying_price: item.buying_price
    })),
    subtotal,
    tax,
    total,
    payment_method: method,
    reference: ref

}]);
    if (error) {
        console.error(error);
        return showToast("Error saving sale", "error");
    }

    // UPDATE STOCK
    for (let item of selectedItems) {
        const product = products.find(p => p.id == item.id);
        if (!product) continue;

        await database
            .from('products')
            .update({ stock: product.stock - item.quantity })
            .eq('id', item.id);
    }

    showReceipt(receiptNumber, total);

    closeCheckoutModal();
    selectedItems = [];
    updateCart();
    loadProducts();

    showToast("Sale complete 🎉");
}
// ================= RECEIPT =================
function showReceipt(number, total) {
    const el = document.getElementById('receiptContent');

    el.innerHTML = `
        <h3>ELTECH</h3>
        <p>Receipt: ${number}</p>
        <hr>
        ${selectedItems.map(i => `
            <div>${i.name} x${i.quantity} = ${formatCurrency(i.price * i.quantity)}</div>
        `).join('')}
        <hr>
        <h2>Total: ${formatCurrency(total)}</h2>
    `;

    document.getElementById('receiptModal').classList.add('active');
}

function closeReceiptModal() {
    document.getElementById('receiptModal').classList.remove('active');
}

// ================= MY SALES =================
async function loadMySales(filter = "today") {

    currentSalesFilter = filter; // ✅ SAVE USER CHOICE

    try {
        let query = database
            .from('transactions')
            .select('*')
            .eq('cashier_name', currentUser.name)
            .order('created_at', { ascending: false });

        const { data, error } = await query;

        if (error) throw error;

        const tbody = document.getElementById('mySalesTable');
        if (!tbody) return;

        if (!data || data.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5">No sales found</td></tr>`;
            return;
        }

        // ✅ FILTER BY DATE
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

        if (!filtered.length) {
            tbody.innerHTML = `<tr><td colspan="5">No sales in this period</td></tr>`;
            return;
        }

       tbody.innerHTML = filtered.map(sale => {

    const kenyaTime = new Date(sale.created_at).toLocaleString('en-KE', {
    hour12: false,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
});

    return `
    <tr>
        <td>${kenyaTime}</td>
        <td>${formatCurrency(sale.subtotal)}</td>
        <td>${formatCurrency(sale.tax)}</td>
        <td>${formatCurrency(sale.total)}</td>
        <td>${sale.payment_method}</td>
    </tr>
    `;
}).join('');

    } catch (err) {
        console.error("LOAD SALES ERROR:", err);
    }
}
function formatCurrency(amount) {
    return "KSh " + Number(amount || 0).toLocaleString();
}
window.switchTab = function(tab, el) {
    document.querySelectorAll('.tab-content').forEach(t => t.style.display = 'none');

    document.getElementById(tab + 'Tab').style.display = 'block';

    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

    if (el) el.classList.add('active');
};
function printSales() {
    const content = document.getElementById('mySalesTable').outerHTML;

    const win = window.open('', '', 'width=900,height=600');
    win.document.write(`
        <html>
        <head>
            <title>Sales Report</title>
            <style>
                body { font-family: Arial; padding:20px; }
                table { width:100%; border-collapse: collapse; }
                th, td { border:1px solid #ccc; padding:10px; text-align:left; }
                th { background:#f5f5f5; }
            </style>
        </head>
        <body>
            <h2>ELTECH Sales Report</h2>
            <table>${content}</table>
        </body>
        </html>
    `);
    win.document.close();
    win.print();
}
setInterval(() => {
    loadMySales(currentSalesFilter); 
}, 5000); 

database
.channel('transactions-changes')
.on('postgres_changes', 
    { event: '*', schema: 'public', table: 'transactions' }, 
    payload => {
        console.log('Change received!', payload);
        loadMySales(currentSalesFilter);
    }
)
.subscribe();
function startLiveClock() {
    const clockEl = document.getElementById('liveClock');
    if (!clockEl) return;

    setInterval(() => {
        const now = new Date();

        const kenyaTime = now.toLocaleString('en-KE', {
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
// ================= INIT =================
displayUserInfo();
loadProducts();
loadMySales(currentSalesFilter);
window.searchPOSProducts = searchPOSProducts;
window.openSellModal = openSellModal;
window.closeSellModal = closeSellModal;
window.confirmSell = confirmSell;
startLiveClock();