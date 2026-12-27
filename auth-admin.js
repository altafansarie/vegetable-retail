// Ansari Vegetable's — Authentication, Security, Gmail Recovery & Owner Backend Management
// Pure client-side implementation persisted in localStorage with SHA-256 salted password hashing
// and optional real Gmail delivery via EmailJS (configured in Owner Security Settings).

(function () {
  "use strict";

  const AUTH_KEYS = {
    owner: "ansari_veg_owner_auth_v1",
    customers: "ansari_veg_customers_v1",
    session: "ansari_veg_session_v1",
    emailConfig: "ansari_veg_emailjs_v1",
    resetTokens: "ansari_veg_reset_otps_v1"
  };

  // Default Credentials (shared with the store owner during setup)
  // Owner:    User ID = "owner" (or "ansari.owner@gmail.com") | Password = "Ansari@2026"
  // Customer: User ID = "customer" (or "customer@gmail.com") | Password = "Fresh@123"
  const DEFAULT_OWNER_PLAIN = "Ansari@2026";
  const DEFAULT_CUSTOMER_PLAIN = "Fresh@123";

  let authModalTab = "customer"; // "customer" | "signup" | "owner" | "forgot"
  let ownerDashTab = "products"; // "products" | "orders" | "customers" | "security"
  let pendingResetState = null;  // { role, userId, gmail, otp, expiresAt }

  // ---------- Safe Storage ----------
  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      window.AnsariStore?.showToast("Browser storage full — use smaller photos.", "error");
      return false;
    }
  }

  // ---------- Password Hashing (SHA-256 + salt, graceful fallback for non-secure contexts) ----------
  function generateSalt() {
    if (window.crypto?.getRandomValues) {
      const arr = new Uint8Array(12);
      crypto.getRandomValues(arr);
      return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
    }
    return Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  function fallbackHash(str) {
    let h1 = 0xdeadbeef ^ str.length;
    let h2 = 0x41c6ce57 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
  }

  async function hashPassword(password, salt) {
    const payload = `${salt}::${password}`;
    if (window.crypto?.subtle && window.TextEncoder) {
      try {
        const enc = new TextEncoder().encode(payload);
        const buf = await crypto.subtle.digest("SHA-256", enc);
        return "sha256:" + Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
      } catch {
        // Fallback below
      }
    }
    return "fb:" + fallbackHash(payload);
  }

  async function verifyPassword(password, record) {
    if (!record || !record.passwordHash || !record.salt) return false;
    const candidate = await hashPassword(password, record.salt);
    return candidate === record.passwordHash;
  }

  // ---------- Seed Default Owner & Demo Customer ----------
  async function ensureSeededAccounts() {
    let owner = loadJSON(AUTH_KEYS.owner, null);
    if (!owner) {
      const salt = generateSalt();
      owner = {
        role: "owner",
        userId: "owner",
        gmail: "ansari.owner@gmail.com",
        name: "Ansari Store Owner",
        salt,
        passwordHash: await hashPassword(DEFAULT_OWNER_PLAIN, salt),
        updatedAt: new Date().toISOString()
      };
      saveJSON(AUTH_KEYS.owner, owner);
    }

    let customers = loadJSON(AUTH_KEYS.customers, null);
    if (!customers) {
      const salt = generateSalt();
      customers = [
        {
          id: "cust-demo-1",
          role: "customer",
          userId: "customer",
          gmail: "customer@gmail.com",
          name: "Priya Sharma",
          phone: "+91 98765 43210",
          salt,
          passwordHash: await hashPassword(DEFAULT_CUSTOMER_PLAIN, salt),
          createdAt: new Date().toISOString()
        }
      ];
      saveJSON(AUTH_KEYS.customers, customers);
    }
  }

  // ---------- Session Helpers ----------
  function getSession() {
    return loadJSON(AUTH_KEYS.session, null);
  }

  function setSession(sess) {
    if (sess) {
      saveJSON(AUTH_KEYS.session, sess);
    } else {
      localStorage.removeItem(AUTH_KEYS.session);
    }
    refreshAuthUI();
    window.AnsariStore?.renderProducts?.();
  }

  function isOwner() {
    return getSession()?.role === "owner";
  }

  function getOwnerRecord() {
    return loadJSON(AUTH_KEYS.owner, null);
  }

  function getCustomers() {
    return loadJSON(AUTH_KEYS.customers, []);
  }

  function refreshAuthUI() {
    const sess = getSession();
    const accLabel = document.getElementById("accountBtnLabel");
    const mobLabel = document.getElementById("mobileAccountLabel");
    const ownerBar = document.getElementById("ownerActiveBar");
    const accBtn = document.getElementById("accountOpenBtn");

    if (sess?.role === "owner") {
      if (accLabel) accLabel.textContent = "Owner";
      if (mobLabel) mobLabel.textContent = "Admin";
      if (ownerBar) ownerBar.classList.remove("hidden");
      if (accBtn) accBtn.classList.add("border-[#254E35]", "text-[#254E35]", "dark:text-[#60A076]");
    } else if (sess?.role === "customer") {
      const first = (sess.name || sess.userId || "Account").split(" ")[0];
      if (accLabel) accLabel.textContent = first;
      if (mobLabel) mobLabel.textContent = first.slice(0, 7);
      if (ownerBar) ownerBar.classList.add("hidden");
      if (accBtn) accBtn.classList.add("border-[#254E35]", "text-[#254E35]", "dark:text-[#60A076]");
    } else {
      if (accLabel) accLabel.textContent = "Login";
      if (mobLabel) mobLabel.textContent = "Login";
      if (ownerBar) ownerBar.classList.add("hidden");
      if (accBtn) accBtn.classList.remove("border-[#254E35]", "text-[#254E35]", "dark:text-[#60A076]");
    }
  }

  // ---------- Optional Real Gmail Dispatch via EmailJS ----------
  async function sendOtpEmail(toGmail, userId, otp) {
    const cfg = loadJSON(AUTH_KEYS.emailConfig, null);
    if (!cfg?.serviceId || !cfg?.templateId || !cfg?.publicKey) {
      return { sent: false, reason: "no_config" };
    }
    try {
      const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service_id: cfg.serviceId,
          template_id: cfg.templateId,
          user_id: cfg.publicKey,
          template_params: {
            to_email: toGmail,
            user_id: userId,
            otp_code: otp,
            brand_name: "Ansari Vegetable's"
          }
        })
      });
      if (res.ok) return { sent: true };
      return { sent: false, reason: "api_error" };
    } catch {
      return { sent: false, reason: "network" };
    }
  }

  function gmailComposeLink(toGmail, subject, bodyText) {
    return (
      "https://mail.google.com/mail/?view=cm&fs=1" +
      "&to=" + encodeURIComponent(toGmail) +
      "&su=" + encodeURIComponent(subject) +
      "&body=" + encodeURIComponent(bodyText)
    );
  }

  // ---------- Auth Modal (Login / Sign Up / Owner / Forgot via Gmail / Profile) ----------
  function openAuthModal(tab) {
    const sess = getSession();
    const modal = document.getElementById("authModal");
    if (sess && !tab) {
      if (sess.role === "owner") {
        openOwnerDashboard("products");
        return;
      }
      renderCustomerProfileModal();
      modal.classList.add("active");
      return;
    }
    authModalTab = tab || (sess?.role === "customer" ? "profile" : "customer");
    if (authModalTab === "profile" && sess?.role === "customer") {
      renderCustomerProfileModal();
    } else {
      renderAuthModalBody();
    }
    modal.classList.add("active");
  }

  function renderAuthModalBody() {
    const body = document.getElementById("authModalBody");
    const esc = window.AnsariStore.escapeHTML;

    const tabs = [
      { id: "customer", label: "Customer" },
      { id: "signup", label: "Sign Up" },
      { id: "owner", label: "Owner Admin" }
    ];

    let inner = "";

    if (authModalTab === "customer") {
      inner = `
        <form id="customerLoginForm" class="space-y-4">
          <div>
            <label class="block text-xs font-medium text-muted mb-1">User ID or Gmail *</label>
            <input name="identifier" required type="text" placeholder="customer or you@gmail.com" class="w-full h-11 px-3.5 rounded-xl border border-subtle surface-muted text-sm text-ink" />
          </div>
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="text-xs font-medium text-muted">Password *</label>
              <button type="button" data-auth-switch="forgot" class="text-[11px] font-medium text-[#254E35] dark:text-[#60A076] hover:underline">Forgot password?</button>
            </div>
            <input name="password" required type="password" placeholder="Enter your password" class="w-full h-11 px-3.5 rounded-xl border border-subtle surface-muted text-sm text-ink" />
          </div>
          <button type="submit" class="w-full btn-buy py-3 rounded-full text-sm font-medium min-h-[44px]">Login as Customer</button>
          <div class="p-3 rounded-2xl surface-muted border border-subtle text-[11px] text-muted">
            Demo customer: ID <code class="text-ink font-semibold">customer</code> · Pass <code class="text-ink font-semibold">Fresh@123</code>
          </div>
        </form>
      `;
    } else if (authModalTab === "signup") {
      inner = `
        <form id="customerSignupForm" class="space-y-3.5">
          <div>
            <label class="block text-xs font-medium text-muted mb-1">Full Name *</label>
            <input name="name" required type="text" placeholder="Rahul Verma" class="w-full h-10 px-3.5 rounded-xl border border-subtle surface-muted text-sm text-ink" />
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-medium text-muted mb-1">Customer User ID *</label>
              <input name="userId" required type="text" placeholder="rahul123" class="w-full h-10 px-3.5 rounded-xl border border-subtle surface-muted text-sm text-ink" />
            </div>
            <div>
              <label class="block text-xs font-medium text-muted mb-1">Mobile (India)</label>
              <input name="phone" type="tel" placeholder="+91 98765 43210" class="w-full h-10 px-3.5 rounded-xl border border-subtle surface-muted text-sm text-ink" />
            </div>
          </div>
          <div>
            <label class="block text-xs font-medium text-muted mb-1">Gmail Address (for password reset) *</label>
            <input name="gmail" required type="email" placeholder="rahul@gmail.com" class="w-full h-10 px-3.5 rounded-xl border border-subtle surface-muted text-sm text-ink" />
          </div>
          <div>
            <label class="block text-xs font-medium text-muted mb-1">Create Password (min 6 chars) *</label>
            <input name="password" required minlength="6" type="password" placeholder="••••••••" class="w-full h-10 px-3.5 rounded-xl border border-subtle surface-muted text-sm text-ink" />
          </div>
          <button type="submit" class="w-full btn-buy py-3 rounded-full text-sm font-medium min-h-[44px]">Create Customer Account</button>
        </form>
      `;
    } else if (authModalTab === "owner") {
      inner = `
        <form id="ownerLoginForm" class="space-y-4">
          <div class="p-3 rounded-2xl surface-muted border border-subtle flex items-start gap-2.5">
            <svg class="shrink-0 mt-0.5 text-[#254E35] dark:text-[#60A076]" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            <p class="text-[11px] text-muted leading-relaxed">Sign in as <strong class="text-ink">Owner</strong> to edit vegetable prices in ₹, replace product photos, view orders, and manage Gmail recovery.</p>
          </div>
          <div>
            <label class="block text-xs font-medium text-muted mb-1">Owner User ID or Gmail *</label>
            <input name="identifier" required type="text" placeholder="owner or ansari.owner@gmail.com" class="w-full h-11 px-3.5 rounded-xl border border-subtle surface-muted text-sm text-ink" />
          </div>
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="text-xs font-medium text-muted">Owner Password *</label>
              <button type="button" data-auth-switch="forgot" class="text-[11px] font-medium text-[#254E35] dark:text-[#60A076] hover:underline">Reset via Gmail</button>
            </div>
            <input name="password" required type="password" placeholder="Enter owner password" class="w-full h-11 px-3.5 rounded-xl border border-subtle surface-muted text-sm text-ink" />
          </div>
          <button type="submit" class="w-full owner-badge py-3 rounded-full text-sm font-medium min-h-[44px] hover:opacity-95 transition-opacity">Enter Owner Backend</button>
        </form>
      `;
    } else if (authModalTab === "forgot") {
      if (!pendingResetState) {
        inner = `
          <form id="forgotRequestForm" class="space-y-4">
            <p class="text-xs text-muted leading-relaxed">
              Enter your <strong class="text-ink">User ID</strong> or linked <strong class="text-ink">Gmail address</strong> to generate a 6-digit recovery OTP and reset your password.
            </p>
            <div>
              <label class="block text-xs font-medium text-muted mb-1">Account Type</label>
              <select name="role" class="w-full h-10 px-3.5 rounded-xl border border-subtle surface-muted text-sm text-ink">
                <option value="customer">Customer Account</option>
                <option value="owner">Owner Admin Account</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-medium text-muted mb-1">User ID or Linked Gmail *</label>
              <input name="identifier" required type="text" placeholder="e.g. ansari.owner@gmail.com" class="w-full h-11 px-3.5 rounded-xl border border-subtle surface-muted text-sm text-ink" />
            </div>
            <button type="submit" class="w-full btn-buy py-3 rounded-full text-sm font-medium min-h-[44px]">Send Reset OTP to Gmail</button>
            <button type="button" data-auth-switch="customer" class="w-full text-xs text-muted hover:text-ink py-1">← Back to Login</button>
          </form>
        `;
      } else {
        const subject = "Ansari Vegetable's Password Reset OTP";
        const mailBody = `Hello ${pendingResetState.userId},\n\nYour 6-digit password reset OTP for Ansari Vegetable's is: ${pendingResetState.otp}\n\nThis code expires in 10 minutes.`;
        const composeUrl = gmailComposeLink(pendingResetState.gmail, subject, mailBody);
        inner = `
          <form id="forgotVerifyForm" class="space-y-4">
            <div class="p-3.5 rounded-2xl badge-sale-soft text-[11px] space-y-1.5">
              <p class="font-semibold">OTP Ready for ${esc(pendingResetState.gmail)}</p>
              <p>${
                pendingResetState.emailed
                  ? "EmailJS sent the OTP directly to your Gmail inbox!"
                  : "Client-side demo mode: verify locally with OTP <strong class='font-mono text-sm'>" + esc(pendingResetState.otp) + "</strong> or open Gmail Compose below. (Add free EmailJS keys in Owner → Security for automatic Gmail emails.)"
              }</p>
              <a href="${composeUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 font-semibold underline mt-1">
                Open in Gmail Compose →
              </a>
            </div>
            <div>
              <label class="block text-xs font-medium text-muted mb-1">6-Digit OTP Code *</label>
              <input name="otp" required maxlength="6" placeholder="123456" class="w-full h-11 px-3.5 rounded-xl border border-subtle surface-muted text-sm text-ink font-mono tracking-widest" />
            </div>
            <div>
              <label class="block text-xs font-medium text-muted mb-1">New Password (min 6 chars) *</label>
              <input name="newPassword" required minlength="6" type="password" placeholder="Enter new strong password" class="w-full h-11 px-3.5 rounded-xl border border-subtle surface-muted text-sm text-ink" />
            </div>
            <button type="submit" class="w-full btn-buy py-3 rounded-full text-sm font-medium min-h-[44px]">Update Password</button>
            <button type="button" id="cancelResetBtn" class="w-full text-xs text-muted hover:text-ink py-1">Cancel</button>
          </form>
        `;
      }
    }

    body.innerHTML = `
      <div class="p-5 sm:p-7 space-y-5">
        <div class="pr-8">
          <p class="text-[10px] uppercase tracking-[0.22em] text-muted">Ansari Vegetable's</p>
          <h3 class="font-serif-editorial text-2xl text-ink mt-0.5">${
            authModalTab === "forgot" ? "Gmail Password Recovery" : "Secure Account Access"
          }</h3>
        </div>

        ${
          authModalTab !== "forgot"
            ? `<div class="grid grid-cols-3 gap-1.5 p-1 rounded-full surface-muted border border-subtle">
                ${tabs
                  .map(
                    (t) => `<button type="button" data-auth-switch="${t.id}"
                      class="py-2 rounded-full text-xs font-medium transition-all ${
                        authModalTab === t.id ? "surface-card text-ink shadow-sm" : "text-muted hover:text-ink"
                      }">${t.label}</button>`
                  )
                  .join("")}
              </div>`
            : ""
        }

        ${inner}
      </div>
    `;

    body.querySelectorAll("[data-auth-switch]").forEach((btn) =>
      btn.addEventListener("click", () => {
        pendingResetState = null;
        authModalTab = btn.dataset.authSwitch;
        renderAuthModalBody();
      })
    );

    const custLogin = body.querySelector("#customerLoginForm");
    if (custLogin) {
      custLogin.addEventListener("submit", async (e) => {
        e.preventDefault();
        const idf = e.target.identifier.value.trim().toLowerCase();
        const pwd = e.target.password.value;
        const found = getCustomers().find(
          (c) => c.userId.toLowerCase() === idf || (c.gmail || "").toLowerCase() === idf
        );
        if (!found || !(await verifyPassword(pwd, found))) {
          window.AnsariStore.showToast("Invalid customer User ID or password", "error");
          return;
        }
        setSession({ role: "customer", userId: found.userId, name: found.name, gmail: found.gmail, phone: found.phone || "" });
        document.getElementById("authModal").classList.remove("active");
        window.AnsariStore.showToast(`Welcome back, ${found.name}!`);
      });
    }

    const custSignup = body.querySelector("#customerSignupForm");
    if (custSignup) {
      custSignup.addEventListener("submit", async (e) => {
        e.preventDefault();
        const name = e.target.name.value.trim();
        const userId = e.target.userId.value.trim().toLowerCase().replace(/\s+/g, "");
        const gmail = e.target.gmail.value.trim().toLowerCase();
        const phone = e.target.phone.value.trim();
        const pwd = e.target.password.value;
        const customers = getCustomers();
        if (customers.some((c) => c.userId.toLowerCase() === userId || (c.gmail || "").toLowerCase() === gmail)) {
          window.AnsariStore.showToast("User ID or Gmail already registered", "error");
          return;
        }
        const salt = generateSalt();
        const record = {
          id: "cust-" + Date.now(),
          role: "customer",
          userId,
          gmail,
          name,
          phone,
          salt,
          passwordHash: await hashPassword(pwd, salt),
          createdAt: new Date().toISOString()
        };
        customers.push(record);
        saveJSON(AUTH_KEYS.customers, customers);
        setSession({ role: "customer", userId, name, gmail, phone });
        document.getElementById("authModal").classList.remove("active");
        window.AnsariStore.showToast(`Account created for ${name}!`);
      });
    }

    const ownerLogin = body.querySelector("#ownerLoginForm");
    if (ownerLogin) {
      ownerLogin.addEventListener("submit", async (e) => {
        e.preventDefault();
        const idf = e.target.identifier.value.trim().toLowerCase();
        const pwd = e.target.password.value;
        const owner = getOwnerRecord();
        const matchesId = owner && (owner.userId.toLowerCase() === idf || (owner.gmail || "").toLowerCase() === idf);
        if (!matchesId || !(await verifyPassword(pwd, owner))) {
          window.AnsariStore.showToast("Invalid owner credentials", "error");
          return;
        }
        setSession({ role: "owner", userId: owner.userId, name: owner.name, gmail: owner.gmail });
        document.getElementById("authModal").classList.remove("active");
        window.AnsariStore.showToast("Owner Mode unlocked — edit prices & photos anytime!");
        openOwnerDashboard("products");
      });
    }

    const forgotReq = body.querySelector("#forgotRequestForm");
    if (forgotReq) {
      forgotReq.addEventListener("submit", async (e) => {
        e.preventDefault();
        const role = e.target.role.value;
        const idf = e.target.identifier.value.trim().toLowerCase();
        let target = null;
        if (role === "owner") {
          const owner = getOwnerRecord();
          if (owner && (owner.userId.toLowerCase() === idf || (owner.gmail || "").toLowerCase() === idf)) {
            target = owner;
          }
        } else {
          target = getCustomers().find(
            (c) => c.userId.toLowerCase() === idf || (c.gmail || "").toLowerCase() === idf
          );
        }
        if (!target) {
          window.AnsariStore.showToast("No matching account found for that ID/Gmail", "error");
          return;
        }
        const otp = String(Math.floor(100000 + Math.random() * 900000));
        const mailRes = await sendOtpEmail(target.gmail, target.userId, otp);
        pendingResetState = {
          role,
          userId: target.userId,
          gmail: target.gmail,
          otp,
          emailed: mailRes.sent,
          expiresAt: Date.now() + 10 * 60 * 1000
        };
        renderAuthModalBody();
      });
    }

    const forgotVerify = body.querySelector("#forgotVerifyForm");
    if (forgotVerify) {
      forgotVerify.addEventListener("submit", async (e) => {
        e.preventDefault();
        const code = e.target.otp.value.trim();
        const newPwd = e.target.newPassword.value;
        if (!pendingResetState || Date.now() > pendingResetState.expiresAt) {
          window.AnsariStore.showToast("OTP expired — request a new one", "error");
          pendingResetState = null;
          renderAuthModalBody();
          return;
        }
        if (code !== pendingResetState.otp) {
          window.AnsariStore.showToast("Incorrect OTP code", "error");
          return;
        }
        const salt = generateSalt();
        const passwordHash = await hashPassword(newPwd, salt);
        if (pendingResetState.role === "owner") {
          const owner = getOwnerRecord();
          owner.salt = salt;
          owner.passwordHash = passwordHash;
          owner.updatedAt = new Date().toISOString();
          saveJSON(AUTH_KEYS.owner, owner);
          authModalTab = "owner";
        } else {
          const customers = getCustomers();
          const idx = customers.findIndex((c) => c.userId === pendingResetState.userId);
          if (idx >= 0) {
            customers[idx].salt = salt;
            customers[idx].passwordHash = passwordHash;
            saveJSON(AUTH_KEYS.customers, customers);
          }
          authModalTab = "customer";
        }
        pendingResetState = null;
        window.AnsariStore.showToast("Password updated securely! Please login.");
        renderAuthModalBody();
      });
    }

    const cancelReset = body.querySelector("#cancelResetBtn");
    if (cancelReset) {
      cancelReset.addEventListener("click", () => {
        pendingResetState = null;
        authModalTab = "customer";
        renderAuthModalBody();
      });
    }
  }

  // ---------- Customer Profile Modal (Order History + Change Password + Logout) ----------
  function renderCustomerProfileModal() {
    const sess = getSession();
    if (!sess) return renderAuthModalBody();
    const body = document.getElementById("authModalBody");
    const esc = window.AnsariStore.escapeHTML;
    const fmt = window.AnsariStore.formatMoney;
    const myOrders = (window.AnsariStore.getOrders() || []).filter(
      (o) => o.customerUserId === sess.userId
    );

    body.innerHTML = `
      <div class="p-5 sm:p-7 space-y-5">
        <div class="pr-8 flex items-center gap-3">
          <div class="w-11 h-11 rounded-full owner-badge flex items-center justify-center font-serif-editorial text-lg">
            ${esc((sess.name || sess.userId || "C")[0].toUpperCase())}
          </div>
          <div class="min-w-0">
            <h3 class="font-serif-editorial text-xl text-ink truncate">${esc(sess.name || sess.userId)}</h3>
            <p class="text-xs text-muted truncate">ID: ${esc(sess.userId)} · ${esc(sess.gmail || "")}</p>
          </div>
        </div>

        <div class="space-y-2">
          <p class="text-[11px] uppercase tracking-[0.18em] text-muted font-medium">Your Orders (${myOrders.length})</p>
          ${
            myOrders.length === 0
              ? `<div class="p-4 rounded-2xl surface-muted border border-subtle text-xs text-muted">No orders yet. Add fresh vegetables and tap Buy!</div>`
              : `<div class="space-y-2 max-h-40 overflow-y-auto">
                  ${myOrders
                    .map(
                      (o) => `
                      <div class="p-3 rounded-2xl surface-muted border border-subtle flex items-center justify-between gap-2 text-xs">
                        <div class="min-w-0">
                          <p class="font-mono font-semibold text-ink">${esc(o.orderId)}</p>
                          <p class="text-muted truncate">${esc(o.itemsSummary || "")}</p>
                        </div>
                        <span class="font-serif-editorial text-base text-ink tabular-nums shrink-0">${fmt(o.total)}</span>
                      </div>`
                    )
                    .join("")}
                </div>`
          }
        </div>

        <form id="custChangePwdForm" class="pt-4 border-t border-subtle space-y-3">
          <p class="text-[11px] uppercase tracking-[0.18em] text-muted font-medium">Change Password</p>
          <input name="current" required type="password" placeholder="Current password" class="w-full h-10 px-3.5 rounded-xl border border-subtle surface-muted text-sm text-ink" />
          <input name="next" required minlength="6" type="password" placeholder="New password (min 6 chars)" class="w-full h-10 px-3.5 rounded-xl border border-subtle surface-muted text-sm text-ink" />
          <button type="submit" class="w-full btn-buy py-2.5 rounded-full text-xs font-medium min-h-[40px]">Update Password</button>
        </form>

        <div class="flex items-center gap-2 pt-2">
          <button id="custLogoutBtn" type="button" class="flex-1 btn-sale py-2.5 rounded-full text-xs font-medium text-red-600 border-red-200 min-h-[40px]">Logout</button>
          <button id="custSwitchOwnerBtn" type="button" class="flex-1 py-2.5 rounded-full border border-subtle text-xs font-medium text-muted hover:text-ink min-h-[40px]">Owner Login</button>
        </div>
      </div>
    `;

    body.querySelector("#custChangePwdForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const customers = getCustomers();
      const idx = customers.findIndex((c) => c.userId === sess.userId);
      if (idx === -1 || !(await verifyPassword(e.target.current.value, customers[idx]))) {
        window.AnsariStore.showToast("Current password is incorrect", "error");
        return;
      }
      const salt = generateSalt();
      customers[idx].salt = salt;
      customers[idx].passwordHash = await hashPassword(e.target.next.value, salt);
      saveJSON(AUTH_KEYS.customers, customers);
      e.target.reset();
      window.AnsariStore.showToast("Customer password updated!");
    });

    body.querySelector("#custLogoutBtn").addEventListener("click", () => {
      setSession(null);
      document.getElementById("authModal").classList.remove("active");
      window.AnsariStore.showToast("Logged out successfully");
    });

    body.querySelector("#custSwitchOwnerBtn").addEventListener("click", () => {
      authModalTab = "owner";
      renderAuthModalBody();
    });
  }

  // ---------- Owner Backend Management Dashboard ----------
  function openOwnerDashboard(tab) {
    if (!isOwner()) {
      openAuthModal("owner");
      return;
    }
    if (tab) ownerDashTab = tab;
    renderOwnerDashboard();
    document.getElementById("ownerDashboardModal").classList.add("active");
  }

  function renderOwnerDashboard() {
    const tabsEl = document.getElementById("ownerDashboardTabs");
    const bodyEl = document.getElementById("ownerDashboardBody");
    const esc = window.AnsariStore.escapeHTML;
    const fmt = window.AnsariStore.formatMoney;
    const products = window.AnsariStore.allProducts();
    const orders = window.AnsariStore.getOrders() || [];
    const customers = getCustomers();

    const tabs = [
      { id: "products", label: `Products (${products.length})` },
      { id: "orders", label: `Orders (${orders.length})` },
      { id: "customers", label: `Customers (${customers.length})` },
      { id: "security", label: "Security & Gmail" }
    ];

    tabsEl.innerHTML = tabs
      .map(
        (t) => `<button type="button" data-dash-tab="${t.id}"
          class="px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
            ownerDashTab === t.id ? "admin-tab-active" : "surface-card border border-subtle text-muted hover:text-ink"
          }">${t.label}</button>`
      )
      .join("");

    tabsEl.querySelectorAll("[data-dash-tab]").forEach((btn) =>
      btn.addEventListener("click", () => {
        ownerDashTab = btn.dataset.dashTab;
        renderOwnerDashboard();
      })
    );

    if (ownerDashTab === "products") {
      bodyEl.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <p class="text-sm font-medium text-ink">Manage Pictures &amp; ₹ Prices</p>
            <p class="text-xs text-muted">Tap “Edit” on any item to replace photos, update price/MRP, or delete.</p>
          </div>
          <div class="flex items-center gap-2">
            <button id="dashAddNewBtn" type="button" class="btn-buy px-4 py-2 rounded-full text-xs font-medium">+ Add New Item</button>
            <button id="dashResetCatalogBtn" type="button" class="btn-sale px-3.5 py-2 rounded-full text-xs font-medium">Reset Defaults</button>
          </div>
        </div>

        <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          ${products
            .map((p) => {
              const photo = p.photos?.[0]?.src || "./content/images/hero-produce.jpg";
              return `
                <div class="surface-muted border border-subtle rounded-2xl p-3 flex gap-3 items-center">
                  <img src="${esc(photo)}" alt="${esc(p.name)}" class="w-16 h-16 rounded-xl object-cover shrink-0 border border-subtle" />
                  <div class="min-w-0 flex-1">
                    <p class="font-serif-editorial text-sm text-ink truncate">${esc(p.name)}</p>
                    <p class="text-xs text-muted tabular-nums">
                      <strong class="text-ink">${fmt(p.price)}</strong>
                      ${p.originalPrice ? `<span class="line-through ml-1">${fmt(p.originalPrice)}</span>` : ""}
                      · ${esc(p.unit || "500g")}
                    </p>
                    <div class="flex items-center gap-2 mt-2">
                      <button type="button" data-dash-edit="${esc(p.id)}" class="px-3 py-1 rounded-full btn-buy text-[11px] font-medium">Edit Photo / ₹</button>
                      <button type="button" data-dash-del="${esc(p.id)}" class="px-2.5 py-1 rounded-full border border-subtle text-[11px] text-muted hover:text-red-500">Del</button>
                    </div>
                  </div>
                </div>`;
            })
            .join("")}
        </div>
      `;

      bodyEl.querySelector("#dashAddNewBtn").addEventListener("click", () => {
        document.getElementById("ownerDashboardModal").classList.remove("active");
        document.getElementById("sell-studio").scrollIntoView({ behavior: "smooth" });
      });

      bodyEl.querySelector("#dashResetCatalogBtn").addEventListener("click", () => {
        if (confirm("Restore all default vegetable prices and photos?")) {
          window.AnsariStore.resetCatalog();
          renderOwnerDashboard();
          window.AnsariStore.showToast("Catalog restored to defaults");
        }
      });

      bodyEl.querySelectorAll("[data-dash-edit]").forEach((btn) =>
        btn.addEventListener("click", () => openProductEditModal(btn.dataset.dashEdit))
      );

      bodyEl.querySelectorAll("[data-dash-del]").forEach((btn) =>
        btn.addEventListener("click", () => {
          if (confirm("Remove this product from Ansari Vegetable's?")) {
            window.AnsariStore.deleteProductById(btn.dataset.dashDel);
            renderOwnerDashboard();
          }
        })
      );
    } else if (ownerDashTab === "orders") {
      const revenue = orders.reduce((s, o) => s + Number(o.total || 0), 0);
      bodyEl.innerHTML = `
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-5">
          <div class="p-4 rounded-2xl surface-muted border border-subtle">
            <p class="text-[10px] uppercase tracking-wider text-muted">Total Orders</p>
            <p class="font-serif-editorial text-2xl text-ink tabular-nums mt-1">${orders.length}</p>
          </div>
          <div class="p-4 rounded-2xl surface-muted border border-subtle">
            <p class="text-[10px] uppercase tracking-wider text-muted">Total Revenue</p>
            <p class="font-serif-editorial text-2xl text-[#254E35] dark:text-[#60A076] tabular-nums mt-1">${fmt(revenue)}</p>
          </div>
          <div class="p-4 rounded-2xl surface-muted border border-subtle col-span-2 sm:col-span-1">
            <p class="text-[10px] uppercase tracking-wider text-muted">Registered Buyers</p>
            <p class="font-serif-editorial text-2xl text-ink tabular-nums mt-1">${customers.length}</p>
          </div>
        </div>
        ${
          orders.length === 0
            ? `<div class="text-center py-12 text-sm text-muted border border-dashed border-subtle rounded-2xl">No customer orders placed yet.</div>`
            : `<div class="space-y-3">
                ${orders
                  .map(
                    (o) => `
                    <div class="p-4 rounded-2xl surface-muted border border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div class="space-y-0.5 min-w-0">
                        <div class="flex items-center gap-2 flex-wrap">
                          <span class="font-mono font-semibold text-ink">${esc(o.orderId)}</span>
                          <span class="px-2 py-0.5 rounded-full badge-sale-soft text-[10px] font-medium">${esc(o.payment || "UPI")}</span>
                        </div>
                        <p class="text-ink font-medium">${esc(o.customerName)} · ${esc(o.address || "")}</p>
                        <p class="text-muted">${esc(o.itemsSummary || "")} · ${esc(o.slot || "")}</p>
                      </div>
                      <span class="font-serif-editorial text-xl text-ink tabular-nums shrink-0">${fmt(o.total)}</span>
                    </div>`
                  )
                  .join("")}
              </div>`
        }
      `;
    } else if (ownerDashTab === "customers") {
      bodyEl.innerHTML = `
        <div class="space-y-3">
          ${customers
            .map(
              (c) => `
              <div class="p-4 rounded-2xl surface-muted border border-subtle flex items-center justify-between gap-3">
                <div class="min-w-0">
                  <p class="font-serif-editorial text-base text-ink truncate">${esc(c.name)}</p>
                  <p class="text-xs text-muted truncate">ID: <strong class="text-ink">${esc(c.userId)}</strong> · Gmail: ${esc(c.gmail)}</p>
                  ${c.phone ? `<p class="text-[11px] text-muted">${esc(c.phone)}</p>` : ""}
                </div>
                <span class="px-2.5 py-1 rounded-full border border-subtle surface-card text-[10px] font-medium text-muted shrink-0">Customer</span>
              </div>`
            )
            .join("")}
        </div>
      `;
    } else if (ownerDashTab === "security") {
      const owner = getOwnerRecord();
      const emailCfg = loadJSON(AUTH_KEYS.emailConfig, { serviceId: "", templateId: "", publicKey: "" });
      bodyEl.innerHTML = `
        <div class="grid md:grid-cols-2 gap-5">
          <!-- Owner Password & Gmail -->
          <form id="ownerSecurityForm" class="p-5 rounded-2xl surface-muted border border-subtle space-y-3.5">
            <div>
              <h4 class="font-serif-editorial text-lg text-ink">Owner Credentials &amp; Gmail</h4>
              <p class="text-xs text-muted">Current User ID: <strong class="text-ink">${esc(owner.userId)}</strong></p>
            </div>
            <div>
              <label class="block text-xs text-muted mb-1">Linked Recovery Gmail</label>
              <input name="gmail" required type="email" value="${esc(owner.gmail || "")}" class="w-full h-10 px-3.5 rounded-xl border border-subtle surface-card text-sm text-ink" />
            </div>
            <div>
              <label class="block text-xs text-muted mb-1">Current Password *</label>
              <input name="currentPwd" required type="password" placeholder="Required to save changes" class="w-full h-10 px-3.5 rounded-xl border border-subtle surface-card text-sm text-ink" />
            </div>
            <div>
              <label class="block text-xs text-muted mb-1">New Password (leave blank to keep)</label>
              <input name="newPwd" minlength="6" type="password" placeholder="Min 6 characters" class="w-full h-10 px-3.5 rounded-xl border border-subtle surface-card text-sm text-ink" />
            </div>
            <button type="submit" class="w-full btn-buy py-2.5 rounded-full text-xs font-medium min-h-[40px]">Save Owner Security</button>
          </form>

          <!-- Optional Real Gmail Sending (EmailJS) -->
          <form id="emailjsConfigForm" class="p-5 rounded-2xl surface-muted border border-subtle space-y-3.5">
            <div>
              <h4 class="font-serif-editorial text-lg text-ink">Connect Gmail Auto-OTP (EmailJS)</h4>
              <p class="text-xs text-muted">Optional: paste free EmailJS keys to automatically send real password-reset OTP emails to Gmail without a backend server.</p>
            </div>
            <div>
              <label class="block text-xs text-muted mb-1">EmailJS Service ID</label>
              <input name="serviceId" value="${esc(emailCfg.serviceId || "")}" placeholder="service_xxxxxxx" class="w-full h-10 px-3.5 rounded-xl border border-subtle surface-card text-xs font-mono text-ink" />
            </div>
            <div>
              <label class="block text-xs text-muted mb-1">EmailJS Template ID</label>
              <input name="templateId" value="${esc(emailCfg.templateId || "")}" placeholder="template_xxxxxxx" class="w-full h-10 px-3.5 rounded-xl border border-subtle surface-card text-xs font-mono text-ink" />
            </div>
            <div>
              <label class="block text-xs text-muted mb-1">EmailJS Public Key</label>
              <input name="publicKey" value="${esc(emailCfg.publicKey || "")}" placeholder="Your public key" class="w-full h-10 px-3.5 rounded-xl border border-subtle surface-card text-xs font-mono text-ink" />
            </div>
            <button type="submit" class="w-full btn-sale py-2.5 rounded-full text-xs font-medium min-h-[40px]">Save Gmail Config</button>
            <p class="text-[10px] text-muted">Note: Client-side HTML/JS stores hashed credentials in browser <code class="text-[10px]">localStorage</code>. For multi-device production security, add a backend server (Firebase / Supabase / Node).</p>
          </form>
        </div>
      `;

      bodyEl.querySelector("#ownerSecurityForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const current = getOwnerRecord();
        if (!(await verifyPassword(e.target.currentPwd.value, current))) {
          window.AnsariStore.showToast("Current owner password is incorrect", "error");
          return;
        }
        current.gmail = e.target.gmail.value.trim().toLowerCase();
        const np = e.target.newPwd.value;
        if (np) {
          const salt = generateSalt();
          current.salt = salt;
          current.passwordHash = await hashPassword(np, salt);
        }
        current.updatedAt = new Date().toISOString();
        saveJSON(AUTH_KEYS.owner, current);
        setSession({ role: "owner", userId: current.userId, name: current.name, gmail: current.gmail });
        e.target.currentPwd.value = "";
        e.target.newPwd.value = "";
        window.AnsariStore.showToast("Owner security & Gmail updated!");
      });

      bodyEl.querySelector("#emailjsConfigForm").addEventListener("submit", (e) => {
        e.preventDefault();
        saveJSON(AUTH_KEYS.emailConfig, {
          serviceId: e.target.serviceId.value.trim(),
          templateId: e.target.templateId.value.trim(),
          publicKey: e.target.publicKey.value.trim()
        });
        window.AnsariStore.showToast("Gmail EmailJS configuration saved!");
      });
    }
  }

  // ---------- Owner Product Quick Editor (Change Picture + Edit ₹ Price) ----------
  function openProductEditModal(id) {
    if (!isOwner()) {
      openAuthModal("owner");
      return;
    }
    const p = window.AnsariStore.findProduct(id);
    if (!p) return;

    const modal = document.getElementById("productEditModal");
    const body = document.getElementById("productEditBody");
    const esc = window.AnsariStore.escapeHTML;

    let editPhotos = (p.photos && p.photos.length ? p.photos : [{ src: "./content/images/hero-produce.jpg", caption: p.name }]).map((x) => ({ ...x }));

    function renderEditPhotos() {
      const strip = body.querySelector("#editPhotosStrip");
      strip.innerHTML = editPhotos
        .map(
          (ph, i) => `
          <div class="relative rounded-xl overflow-hidden aspect-square border ${i === 0 ? "border-2 border-[#254E35]" : "border-subtle"} group surface-muted">
            <img src="${esc(ph.src)}" alt="" class="w-full h-full object-cover" />
            ${
              i === 0
                ? `<span class="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-[#254E35] text-white text-[9px] font-medium">Cover</span>`
                : `<button type="button" data-e-cover="${i}" class="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/65 text-white text-[9px]">Cover</button>`
            }
            <button type="button" data-e-del="${i}" class="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white text-[11px] flex items-center justify-center" aria-label="Delete photo">×</button>
          </div>`
        )
        .join("");

      strip.querySelectorAll("[data-e-cover]").forEach((btn) =>
        btn.addEventListener("click", () => {
          const i = Number(btn.dataset.eCover);
          const [it] = editPhotos.splice(i, 1);
          editPhotos.unshift(it);
          renderEditPhotos();
        })
      );
      strip.querySelectorAll("[data-e-del]").forEach((btn) =>
        btn.addEventListener("click", () => {
          if (editPhotos.length <= 1) {
            window.AnsariStore.showToast("Keep at least 1 picture on the box", "error");
            return;
          }
          editPhotos.splice(Number(btn.dataset.eDel), 1);
          renderEditPhotos();
        })
      );
    }

    body.innerHTML = `
      <form id="ownerEditProductForm" class="p-5 sm:p-7 space-y-5">
        <div class="pr-8">
          <span class="px-2 py-0.5 rounded-full owner-badge text-[10px] font-semibold uppercase tracking-wider">Edit Sales Box</span>
          <h3 class="font-serif-editorial text-2xl text-ink mt-1">${esc(p.name)}</h3>
        </div>

        <!-- Change Picture Section -->
        <div class="space-y-2.5">
          <label class="block text-xs font-semibold uppercase tracking-[0.14em] text-ink">Change Pictures</label>
          <div id="editPhotosStrip" class="grid grid-cols-4 sm:grid-cols-6 gap-2"></div>

          <div class="flex flex-wrap gap-2">
            <label class="px-3.5 py-2 rounded-full btn-sale text-xs font-medium cursor-pointer inline-flex items-center gap-1.5">
              <input id="editPhotoFile" type="file" accept="image/*" multiple class="hidden" />
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
              Upload New Photo
            </label>
            <input id="editPhotoUrl" type="url" placeholder="Or paste photo URL..." class="flex-1 h-9 px-3.5 rounded-full border border-subtle surface-muted text-xs text-ink min-w-[140px]" />
            <button id="editPhotoUrlBtn" type="button" class="px-3.5 h-9 rounded-full border border-subtle text-xs font-medium text-ink">Add URL</button>
          </div>

          <div class="grid grid-cols-6 gap-1.5 pt-1">
            ${CONTENT_LIBRARY_PHOTOS.slice(0, 6)
              .map(
                (ph, idx) => `
                <button type="button" data-e-lib="${idx}" title="Replace cover with ${esc(ph.caption)}"
                  class="rounded-lg overflow-hidden aspect-[4/3] border border-subtle hover:border-[#254E35]">
                  <img src="${esc(ph.src)}" alt="${esc(ph.caption)}" class="w-full h-full object-cover" />
                </button>`
              )
              .join("")}
          </div>
          <p class="text-[10px] text-muted">Tap a quick library thumbnail to set it as the new cover photo.</p>
        </div>

        <!-- Edit Details & Price (₹) -->
        <div class="grid sm:grid-cols-2 gap-3.5">
          <div class="sm:col-span-2">
            <label class="block text-xs text-muted mb-1">Product Title *</label>
            <input name="name" required value="${esc(p.name)}" class="w-full h-10 px-3.5 rounded-xl border border-subtle surface-muted text-sm text-ink" />
          </div>
          <div>
            <label class="block text-xs text-muted mb-1">Sale Price (₹) *</label>
            <input name="price" required type="number" step="1" min="1" value="${esc(p.price)}" class="w-full h-10 px-3.5 rounded-xl border border-subtle surface-muted text-sm text-ink tabular-nums" />
          </div>
          <div>
            <label class="block text-xs text-muted mb-1">Original MRP (₹) <span class="opacity-60">(blank = no sale)</span></label>
            <input name="originalPrice" type="number" step="1" min="1" value="${p.originalPrice ? esc(p.originalPrice) : ""}" class="w-full h-10 px-3.5 rounded-xl border border-subtle surface-muted text-sm text-ink tabular-nums" />
          </div>
          <div>
            <label class="block text-xs text-muted mb-1">Unit / Weight</label>
            <input name="unit" value="${esc(p.unit || "500g")}" class="w-full h-10 px-3.5 rounded-xl border border-subtle surface-muted text-sm text-ink" />
          </div>
          <div>
            <label class="block text-xs text-muted mb-1">Farm Name</label>
            <input name="farm" value="${esc(p.farm || "")}" class="w-full h-10 px-3.5 rounded-xl border border-subtle surface-muted text-sm text-ink" />
          </div>
          <div class="sm:col-span-2">
            <label class="block text-xs text-muted mb-1">Description</label>
            <textarea name="description" rows="2" class="w-full p-3 rounded-xl border border-subtle surface-muted text-sm text-ink resize-none">${esc(p.description || "")}</textarea>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2.5 pt-2">
          <button type="submit" class="flex-1 btn-buy py-3 rounded-full text-sm font-medium min-h-[44px]">Save Changes</button>
          <button type="button" id="editDeleteBtn" class="btn-sale px-5 py-3 rounded-full text-sm font-medium text-red-600 min-h-[44px]">Delete</button>
        </div>
      </form>
    `;

    renderEditPhotos();

    body.querySelector("#editPhotoFile").addEventListener("change", (e) => {
      const files = Array.from(e.target.files).filter((f) => f.type.startsWith("image/"));
      files.forEach((file) => {
        const reader = new FileReader();
        reader.onload = (ev) => {
          editPhotos.unshift({ src: ev.target.result, caption: file.name.replace(/\.[^.]+$/, "") });
          if (editPhotos.length > 6) editPhotos = editPhotos.slice(0, 6);
          renderEditPhotos();
        };
        reader.readAsDataURL(file);
      });
    });

    body.querySelector("#editPhotoUrlBtn").addEventListener("click", () => {
      const url = body.querySelector("#editPhotoUrl").value.trim();
      if (!url) return;
      editPhotos.unshift({ src: url, caption: "Updated photo" });
      if (editPhotos.length > 6) editPhotos = editPhotos.slice(0, 6);
      body.querySelector("#editPhotoUrl").value = "";
      renderEditPhotos();
    });

    body.querySelectorAll("[data-e-lib]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const ph = CONTENT_LIBRARY_PHOTOS[Number(btn.dataset.eLib)];
        editPhotos.unshift({ src: ph.src, caption: ph.caption });
        if (editPhotos.length > 6) editPhotos = editPhotos.slice(0, 6);
        renderEditPhotos();
      })
    );

    body.querySelector("#ownerEditProductForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const newPrice = Math.max(1, Number(e.target.price.value));
      const origVal = Number(e.target.originalPrice.value);
      const originalPrice = origVal > newPrice ? origVal : null;
      const unit = e.target.unit.value.trim() || "500g";

      window.AnsariStore.updateProduct(id, {
        name: e.target.name.value.trim(),
        price: newPrice,
        originalPrice,
        onSale: Boolean(originalPrice),
        unit,
        weightOptions:
          p.weightOptions && p.weightOptions.length
            ? p.weightOptions.map((opt, idx) => (idx === 0 ? { ...opt, label: unit } : opt))
            : [{ label: unit, mult: 1 }],
        farm: e.target.farm.value.trim() || "Ansari Vegetable's",
        description: e.target.description.value.trim(),
        photos: editPhotos
      });

      modal.classList.remove("active");
      if (document.getElementById("ownerDashboardModal").classList.contains("active")) {
        renderOwnerDashboard();
      }
      window.AnsariStore.showToast("Saved updated photo & ₹ price!");
    });

    body.querySelector("#editDeleteBtn").addEventListener("click", () => {
      if (confirm("Delete this vegetable box?")) {
        window.AnsariStore.deleteProductById(id);
        modal.classList.remove("active");
        if (document.getElementById("ownerDashboardModal").classList.contains("active")) {
          renderOwnerDashboard();
        }
      }
    });

    modal.classList.add("active");
  }

  // ---------- Public Bridge & Event Wiring ----------
  window.AnsariAuth = {
    isOwner,
    getSession,
    openAuthModal,
    openOwnerDashboard,
    openProductEditModal,
    refreshAuthUI
  };

  function wireAuthEvents() {
    document.getElementById("accountOpenBtn")?.addEventListener("click", () => openAuthModal());
    document.getElementById("mobileAccountBtn")?.addEventListener("click", () => openAuthModal());
    document.getElementById("announcementOwnerBtn")?.addEventListener("click", () => openOwnerDashboard("products"));
    document.getElementById("quickOwnerEditBtn")?.addEventListener("click", () => openOwnerDashboard("products"));
    document.getElementById("footerCustomerLoginBtn")?.addEventListener("click", () => openAuthModal("customer"));
    document.getElementById("footerOwnerLoginBtn")?.addEventListener("click", () => openAuthModal("owner"));
    document.getElementById("footerForgotBtn")?.addEventListener("click", () => openAuthModal("forgot"));

    document.getElementById("ownerBarDashboardBtn")?.addEventListener("click", () => openOwnerDashboard("products"));
    document.getElementById("ownerBarLogoutBtn")?.addEventListener("click", () => {
      setSession(null);
      window.AnsariStore?.showToast("Owner logged out");
    });

    document.getElementById("ownerDashLogoutBtn")?.addEventListener("click", () => {
      setSession(null);
      document.getElementById("ownerDashboardModal").classList.remove("active");
      window.AnsariStore?.showToast("Owner logged out");
    });
    document.getElementById("ownerDashCloseBtn")?.addEventListener("click", () =>
      document.getElementById("ownerDashboardModal").classList.remove("active")
    );
    document.getElementById("authModalClose")?.addEventListener("click", () =>
      document.getElementById("authModal").classList.remove("active")
    );
    document.getElementById("productEditClose")?.addEventListener("click", () =>
      document.getElementById("productEditModal").classList.remove("active")
    );

    ["authModal", "ownerDashboardModal", "productEditModal"].forEach((id) => {
      const m = document.getElementById(id);
      if (!m) return;
      m.addEventListener("click", (e) => {
        if (e.target === m) m.classList.remove("active");
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        ["authModal", "ownerDashboardModal", "productEditModal"].forEach((id) =>
          document.getElementById(id)?.classList.remove("active")
        );
      }
    });
  }

  ensureSeededAccounts().then(() => {
    refreshAuthUI();
    wireAuthEvents();
    window.AnsariStore?.renderProducts?.();
  });
})();
