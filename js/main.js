
// ================= SUPABASE INIT =================
const SUPABASE_URL = "https://ovanuetwdswbgyzpkggj.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im92YW51ZXR3ZHN3Ymd5enBrZ2dqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYxNzY2MTksImV4cCI6MjA5MTc1MjYxOX0.J_zndBSkDnnCPUJkQMo96_vunzYJ3-rZyL9JxSDU0lw";

// ✅ CREATE CLIENT
window.db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);


// ================= ROLE =================
let currentRole = 'cashier';

// ============================================
// ROLE SELECTION
// ============================================
function selectRole(role) {
    sessionStorage.setItem('selectedRole', role);
    window.location.href = 'login.html';
}

// ============================================
// LOGIN SYSTEM
// ============================================
async function login(role) {

    const username = document.getElementById('username')?.value.trim();
    const password = document.getElementById('password')?.value.trim();
    const loginBtn = document.querySelector('.login-btn');

    if (!username || !password) {
        showError("Please fill all fields");
        return;
    }

    if (loginBtn) {
        loginBtn.textContent = "Signing in...";
        loginBtn.disabled = true;
    }
let user = null;

try {

    // ================= ADMIN LOGIN =================
    if (role === 'admin') {

        const { data, error } = await db.auth.signInWithPassword({
            email: username,
            password: password
        });

        if (error || !data.user) {
            showError("Invalid admin credentials");

            if (loginBtn) {
                loginBtn.disabled = false;
                loginBtn.textContent = "Sign In as Admin";
            }

            return;
        }

        user = {
            id: data.user.id,
            name: data.user.email,
            role: "admin"
        };
    }

    // ✅ IMPORTANT: use ELSE IF
    else if (role === 'cashier') {

        const { data, error } = await db
            .from('cashiers')
            .select('*')
            .eq('email', username)
            .eq('phone', password)
            .maybeSingle();

        if (error) {
            console.error(error);
            showError("Database error");

            if (loginBtn) {
                loginBtn.disabled = false;
                loginBtn.textContent = "Sign In as Cashier";
            }

            return;
        }

        if (!data) {
            showError("Invalid cashier credentials");

            if (loginBtn) {
                loginBtn.disabled = false;
                loginBtn.textContent = "Sign In as Cashier";
            }

            return;
        }

        user = {
            id: data.id,
            name: data.name,
            role: "cashier"
        };
    }

    // ✅ SAFETY CHECK (VERY IMPORTANT)
    if (!user) {
        showError("Invalid role or login");

        if (loginBtn) {
            loginBtn.disabled = false;
            loginBtn.textContent = "Sign In";
        }

        return;
    }

    // ================= SUCCESS =================
    sessionStorage.setItem('currentUser', JSON.stringify(user));

    showSuccess("Login successful!");

    setTimeout(() => {
        window.location.href =
            user.role === 'admin'
                ? 'admin-dashboard.html'
                : 'cashier-dashboard.html';
    }, 500);

} catch (err) {
    console.error(err);
    showError("Connection error");

    if (loginBtn) {
        loginBtn.disabled = false;
        loginBtn.textContent = "Sign In";
    }
}

}
// ============================================
// HANDLE LOGIN
// ============================================
function handleLogin(event) {
    event.preventDefault();

    const role = sessionStorage.getItem('selectedRole') || currentRole || 'cashier';

    login(role);
}

// ============================================
// PASSWORD TOGGLE
// ============================================
function togglePassword(id) {
    const input = document.getElementById(id);
    if (input) {
        input.type = input.type === "password" ? "text" : "password";
    }
}

// ============================================
// AUTH CHECK
// ============================================
function checkAuth(requiredRole) {
    const user = JSON.parse(sessionStorage.getItem('currentUser'));

    if (!user) {
        window.location.href = 'login.html';
        return null;
    }

    if (requiredRole && user.role !== requiredRole) {
        logout();
        return null;
    }

    return user;
}

// ============================================
// LOGOUT
// ============================================
function logout() {
    sessionStorage.clear();
    window.location.href = 'index.html';
}

// ============================================
// UI HELPERS
// ============================================
function showError(message) {
    const el = document.getElementById('errorMsg');
    if (!el) return;

    el.textContent = message;
    el.style.color = "#ef4444";
}

function showSuccess(message) {
    const el = document.getElementById('errorMsg');
    if (!el) return;

    el.textContent = message;
    el.style.color = "#22c55e";
}

// ============================================
// FORMAT CURRENCY
// ============================================
function formatCurrency(amount) {
    return `KSh ${(amount || 0).toLocaleString('en-KE')}`;
}

// ============================================
// RECEIPT NUMBER
// ============================================
function generateReceiptNumber() {
    const d = new Date();
    const rand = Math.floor(Math.random() * 1000);

    return `INV-${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}-${rand}`;
}

const text = "WELCOME TO ELTECH POS";
let index = 0;

function typeEffect() {
    const el = document.getElementById("typingText");
    if (!el) return;

    if (index < text.length) {
        el.textContent += text.charAt(index);
        index++;
        setTimeout(typeEffect, 80);
    } else {
        // Restart typing after delay
        setTimeout(() => {
            el.textContent = "";
            index = 0;
            typeEffect();
        }, 1500);
    }
}

window.addEventListener("DOMContentLoaded", typeEffect);

// ============================================
// AUTO ROLE DETECT
// ============================================
window.onload = function () {
    let role = sessionStorage.getItem('selectedRole') || 'cashier';

    if (role === 'administrator') role = 'admin';

    currentRole = role;

    const btn = document.getElementById('loginBtn');
    const label = document.getElementById('roleLabel');

    if (btn) {
        btn.textContent =
            role === 'admin'
                ? 'Sign In as Admin'
                : 'Sign In as Cashier';
    }

    if (label) {
        label.textContent =
            role === 'admin'
                ? 'Admin Portal'
                : 'Cashier Portal';
    }
};

