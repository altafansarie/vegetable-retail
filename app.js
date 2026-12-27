// Ansari Vegetable's — Minimalist Vegetable Retail Application Logic (India ₹ INR)
// Supports catalog overrides (Owner photo/price edits), orders ledger, cart drawer,
// promo codes, wishlist, mobile navigation, dark mode, and Sell Studio photo uploads.

(function () {
  "use strict";

  const STORAGE_KEYS = {
    cart: "ansari_veg_cart_v1",
    wishlist: "ansari_veg_wishlist_v1",
    userProducts: "ansari_veg_user_products_v1",
    overrides: "ansari_veg_overrides_v1",
    deletedIds: "ansari_veg_deleted_v1",
    orders: "ansari_veg_orders_v1",
    theme: "ansari_veg_theme_v1"
  };

  const DEFAULT_PHOTO = "./content/images/hero-produce.jpg";
  const FREE_SHIPPING_THRESHOLD = 499;
  const SHIPPING_FEE = 40;

  // ---------- State ----------
  let userProducts = loadJSON(STORAGE_KEYS.userProducts, []);
  let productOverrides = loadJSON(STORAGE_KEYS.overrides, {});
  let deletedIds = loadJSON(STORAGE_KEYS.deletedIds, []);
  let orders = loadJSON(STORAGE_KEYS.orders, []);
  let cart = loadJSON(STORAGE_KEYS.cart, []);
  let wishlist = loadJSON(STORAGE_KEYS.wishlist, []);
  let activeCategory = "all";
  let searchQuery = "";
  let sortMode = "featured";
  let promoApplied = false;

  const cardPhotoIndex = {};
  const cardWeightIndex = {};
  let studioPhotos = [{ src: DEFAULT_PHOTO, caption: "Morning Harvest Bowl" }];

  // ---------- Helpers ----------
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
    } catch {
      showToast("Storage full — try smaller photos.", "error");
    }
  }

  function applyOverride(product) {
    const ov = productOverrides[product.id];
    return ov ? { ...product, ...ov } : product;
  }

  function allProducts() {
    return [...userProducts, ...DEFAULT_PRODUCTS]
      .filter((p) => !deletedIds.includes(p.id))
      .map(applyOverride);
  }

  function findProduct(id) {
    return allProducts().find((p) => p.id === id);
  }

  function updateProduct(id, patch) {
    const userIdx = userProducts.findIndex((p) => p.id === id);
    if (userIdx !== -1) {
      userProducts[userIdx] = { ...userProducts[userIdx], ...patch };
      saveJSON(STORAGE_KEYS.userProducts, userProducts);
    } else {
      productOverrides[id] = { ...(productOverrides[id] || {}), ...patch };
      saveJSON(STORAGE_KEYS.overrides, productOverrides);
    }
    syncFeaturedSaleBox();
    renderProducts();
    updateWishlistUI();
  }

  function deleteProductById(id) {
    const userIdx = userProducts.findIndex((p) => p.id === id);
    if (userIdx !== -1) {
      userProducts.splice(userIdx, 1);
      saveJSON(STORAGE_KEYS.userProducts, userProducts);
    } else if (!deletedIds.includes(id)) {
      deletedIds.push(id);
      saveJSON(STORAGE_KEYS.deletedIds, deletedIds);
    }
    cart = cart.filter((i) => i.id !== id);
    wishlist = wishlist.filter((w) => w !== id);
    saveJSON(STORAGE_KEYS.cart, cart);
    saveJSON(STORAGE_KEYS.wishlist, wishlist);
    renderProducts();
    updateCartUI();
    updateWishlistUI();
    syncFeaturedSaleBox();
    showToast("Product removed from catalog");
  }

  function resetCatalog() {
    productOverrides = {};
    deletedIds = [];
    localStorage.removeItem(STORAGE_KEYS.overrides);
    localStorage.removeItem(STORAGE_KEYS.deletedIds);
    renderProducts();
    syncFeaturedSaleBox();
    updateWishlistUI();
  }

  function formatMoney(num) {
    const rounded = Math.round(Number(num || 0));
    return "₹" + rounded.toLocaleString("en-IN");
  }

  function escapeHTML(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function discountPercent(product) {
    if (!product.originalPrice || product.originalPrice <= product.price) return 0;
    return Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100);
  }

  function getActivePrice(product, weightIdx) {
    const opts = product.weightOptions || [{ label: product.unit || "500g", mult: 1 }];
    const opt = opts[weightIdx] || opts[0];
    return {
      price: Math.round(product.price * opt.mult),
      originalPrice: product.originalPrice ? Math.round(product.originalPrice * opt.mult) : null,
      label: opt.label
    };
  }

  function categoryIcon(id) {
    const icons = {
      all: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>`,
      sale: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>`,
      leafy: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>`,
      roots: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 22c-3-4.5-6-8.5-6-12a6 6 0 1 1 12 0c0 3.5-3 7.5-6 12Z"/><circle cx="12" cy="10" r="2"/></svg>`,
      nightshades: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="13" r="8"/><path d="M12 5V2"/><path d="M9 5c1.5 1 4.5 1 6 0"/></svg>`,
      herbs: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 22V8"/><path d="M12 14c-3 0-5-2-5-5 3 0 5 2 5 5Z"/><path d="M12 11c3 0 5-2 5-5-3 0-5 2-5 5Z"/></svg>`,
      mushrooms: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 13a8 8 0 0 1 16 0H4Z"/><path d="M10 13v7a2 2 0 0 0 4 0v-7"/></svg>`,
      crates: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>`
    };
    return icons[id] || icons.all;
  }

  // ---------- Toast ----------
  function showToast(message, type = "default") {
    const stack = document.getElementById("toastStack");
    if (!stack) return;
    const toast = document.createElement("div");
    const dotColor =
      type === "sale"
        ? "bg-[#BA4E2A]"
        : type === "error"
        ? "bg-red-500"
        : "bg-[#254E35] dark:bg-[#60A076]";
    toast.className =
      "toast-enter pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-full surface-card border border-subtle shadow-lg text-xs font-medium text-ink";
    toast.innerHTML = `<span class="w-2 h-2 rounded-full ${dotColor} shrink-0"></span><span class="truncate">${escapeHTML(message)}</span>`;
    stack.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(8px)";
      toast.style.transition = "opacity 0.2s ease, transform 0.2s ease";
      setTimeout(() => toast.remove(), 220);
    }, 2900);
  }

  // ---------- Theme ----------
  function initTheme() {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    if (saved === "dark") document.documentElement.classList.add("dark");
    document.getElementById("themeToggle").addEventListener("click", () => {
      const isDark = document.documentElement.classList.toggle("dark");
      localStorage.setItem(STORAGE_KEYS.theme, isDark ? "dark" : "light");
    });
  }

  // ---------- Hero & Featured Sale Box (Synced with Owner Edits) ----------
  function syncFeaturedSaleBox() {
    const crate = findProduct("v-crate") || allProducts()[0];
    if (!crate) return;
    const photos = crate.photos && crate.photos.length ? crate.photos : [{ src: DEFAULT_PHOTO, caption: crate.name }];
    const pct = discountPercent(crate);
    const saved = crate.originalPrice && crate.originalPrice > crate.price ? crate.originalPrice - crate.price : 0;

    const mainImg = document.getElementById("featuredMainImg");
    const thumbsWrap = document.getElementById("featuredThumbs");
    const counter = document.getElementById("featuredPhotoCounter");
    if (mainImg) mainImg.src = photos[0].src;
    if (counter) counter.textContent = `1 / ${Math.min(4, photos.length)} Photos`;
    document.getElementById("featuredTitle").textContent = `${crate.name} (${crate.unit || "5kg"})`;
    document.getElementById("featuredDesc").textContent = crate.description || "";
    document.getElementById("featuredPrice").textContent = formatMoney(crate.price);
    const origEl = document.getElementById("featuredOriginalPrice");
    const pillEl = document.getElementById("featuredSavingsPill");
    const saveLbl = document.getElementById("featuredSaveLabel");
    if (saved > 0) {
      origEl.textContent = formatMoney(crate.originalPrice);
      origEl.classList.remove("hidden");
      pillEl.textContent = `Save ${formatMoney(saved)}`;
      pillEl.classList.remove("hidden");
      saveLbl.textContent = `Save ${pct}% Today`;
    } else {
      origEl.classList.add("hidden");
      pillEl.classList.add("hidden");
      saveLbl.textContent = "Fresh Morning Lot";
    }

    if (thumbsWrap) {
      const shown = photos.slice(0, 4);
      thumbsWrap.innerHTML = shown
        .map(
          (ph, i) => `
          <button type="button" data-idx="${i}" data-src="${escapeHTML(ph.src)}"
            class="feat-thumb relative rounded-xl overflow-hidden aspect-[4/3] transition-all ${
              i === 0 ? "border-2 border-[#254E35]" : "border border-subtle opacity-75 hover:opacity-100"
            }">
            <img src="${escapeHTML(ph.src)}" alt="${escapeHTML(ph.caption || "")}" class="w-full h-full object-cover" />
          </button>`
        )
        .join("");

      const featThumbs = thumbsWrap.querySelectorAll(".feat-thumb");
      featThumbs.forEach((btn) => {
        btn.addEventListener("click", () => {
          mainImg.style.opacity = "0.25";
          setTimeout(() => {
            mainImg.src = btn.dataset.src;
            counter.textContent = `${Number(btn.dataset.idx) + 1} / ${featThumbs.length} Photos`;
            mainImg.style.opacity = "1";
          }, 120);
          featThumbs.forEach((b) => {
            b.classList.remove("border-2", "border-[#254E35]");
            b.classList.add("border", "border-subtle", "opacity-75");
          });
          btn.classList.add("border-2", "border-[#254E35]");
          btn.classList.remove("border", "border-subtle", "opacity-75");
        });
      });
    }
  }

  function initHeroAndFeatured() {
    const heroImg = document.getElementById("heroMainPhoto");
    const heroCap = document.getElementById("heroCaption");
    document.querySelectorAll(".hero-thumb").forEach((btn) => {
      btn.addEventListener("click", () => {
        heroImg.style.opacity = "0.25";
        setTimeout(() => {
          heroImg.src = btn.dataset.heroSrc;
          heroCap.textContent = btn.dataset.heroCaption;
          heroImg.style.opacity = "1";
        }, 120);
        document.querySelectorAll(".hero-thumb").forEach((b) => {
          b.classList.remove("border-2", "border-[#254E35]");
          b.classList.add("border", "border-subtle", "opacity-70");
        });
        btn.classList.add("border-2", "border-[#254E35]");
        btn.classList.remove("border", "border-subtle", "opacity-70");
      });
    });

    syncFeaturedSaleBox();

    document.getElementById("featuredBuyBtn").addEventListener("click", () => {
      const target = findProduct("v-crate") || allProducts()[0];
      if (!target) return;
      addToCart(target.id, 0, 1);
      openCartDrawer();
    });

    document.getElementById("featuredSaleBtn").addEventListener("click", () => {
      const target = findProduct("v-crate") || allProducts()[0];
      if (!target) return;
      openSaleModal(target.id);
    });

    let remaining = 5 * 3600 + 42 * 60 + 18;
    const hEl = document.getElementById("timerHrs");
    const mEl = document.getElementById("timerMin");
    const sEl = document.getElementById("timerSec");
    setInterval(() => {
      remaining = remaining > 0 ? remaining - 1 : 6 * 3600;
      hEl.textContent = String(Math.floor(remaining / 3600)).padStart(2, "0");
      mEl.textContent = String(Math.floor((remaining % 3600) / 60)).padStart(2, "0");
      sEl.textContent = String(remaining % 60).padStart(2, "0");
    }, 1000);
  }

  // ---------- Category Photo Boxes ----------
  function renderCategoryBoxes() {
    const wrap = document.getElementById("categoryPhotoBoxes");
    const boxCats = CATEGORY_META.filter((c) => c.id !== "all" && c.id !== "sale");
    wrap.innerHTML = boxCats
      .map((cat) => {
        const isActive = activeCategory === cat.id;
        return `
          <button type="button" data-box-cat="${cat.id}"
            class="sales-box text-left surface-card border rounded-2xl overflow-hidden transition-all ${
              isActive ? "border-[#254E35] ring-1 ring-[#254E35]/40" : "border-subtle"
            }">
            <div class="sales-photo-stage aspect-[4/3]">
              <img src="${escapeHTML(cat.photo)}" alt="${escapeHTML(cat.label)}" class="main-photo w-full h-full object-cover" loading="lazy" />
            </div>
            <div class="p-2.5 sm:p-3">
              <p class="font-serif-editorial text-xs sm:text-sm text-ink truncate">${escapeHTML(cat.label)}</p>
              <p class="text-[10px] sm:text-[11px] text-muted truncate mt-0.5">${escapeHTML(cat.tagline)}</p>
            </div>
          </button>`;
      })
      .join("");

    wrap.querySelectorAll("[data-box-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeCategory = btn.dataset.boxCat;
        renderCategoryBoxes();
        renderCategories();
        renderProducts();
        document.getElementById("market").scrollIntoView({ behavior: "smooth" });
      });
    });
  }

  // ---------- Category Pills ----------
  function renderCategories() {
    const bar = document.getElementById("categoryBar");
    bar.innerHTML = CATEGORY_META.map((cat) => {
      const active = activeCategory === cat.id;
      const cls = active
        ? "bg-[#1A241E] text-white dark:bg-[#F2F1EC] dark:text-[#111613] border-transparent"
        : "surface-card text-muted border-subtle hover:text-ink hover:border-[#254E35]";
      return `
        <button type="button" data-cat="${cat.id}"
          class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs font-medium whitespace-nowrap transition-all ${cls}">
          ${categoryIcon(cat.id)}
          <span>${escapeHTML(cat.label)}</span>
        </button>`;
    }).join("");

    bar.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeCategory = btn.dataset.cat;
        renderCategoryBoxes();
        renderCategories();
        renderProducts();
      });
    });
  }

  // ---------- Filter & Sort ----------
  function getFilteredProducts() {
    let list = allProducts();

    if (activeCategory === "sale") {
      list = list.filter((p) => p.onSale || discountPercent(p) > 0);
    } else if (activeCategory !== "all") {
      list = list.filter((p) => p.category === activeCategory);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.farm || "").toLowerCase().includes(q) ||
          (p.origin || "").toLowerCase().includes(q) ||
          (p.description || "").toLowerCase().includes(q)
      );
    }

    if (sortMode === "price-asc") list = [...list].sort((a, b) => a.price - b.price);
    else if (sortMode === "price-desc") list = [...list].sort((a, b) => b.price - a.price);
    else if (sortMode === "discount") list = [...list].sort((a, b) => discountPercent(b) - discountPercent(a));
    else if (sortMode === "rating") list = [...list].sort((a, b) => (b.rating || 0) - (a.rating || 0));

    return list;
  }

  // ---------- Product Sales Boxes ----------
  function renderProducts() {
    const grid = document.getElementById("productGrid");
    const empty = document.getElementById("emptyState");
    const summary = document.getElementById("resultSummary");
    const items = getFilteredProducts();
    const ownerLoggedIn = Boolean(window.AnsariAuth?.isOwner?.());

    summary.textContent = `Showing ${items.length} fresh ${items.length === 1 ? "item" : "items"}`;

    if (items.length === 0) {
      grid.innerHTML = "";
      empty.classList.remove("hidden");
      return;
    }

    empty.classList.add("hidden");

    grid.innerHTML = items
      .map((product) => {
        const photos = product.photos && product.photos.length
          ? product.photos
          : [{ src: DEFAULT_PHOTO, caption: product.name }];
        const activePhotoIdx = cardPhotoIndex[product.id] || 0;
        const safePhotoIdx = activePhotoIdx < photos.length ? activePhotoIdx : 0;
        const currentPhoto = photos[safePhotoIdx];

        const weightOpts = product.weightOptions || [{ label: product.unit || "500g", mult: 1 }];
        const activeWIdx = cardWeightIndex[product.id] || 0;
        const pricing = getActivePrice(product, activeWIdx);
        const pct = discountPercent(product);
        const isSaved = wishlist.includes(product.id);
        const isUserListed = Boolean(product.isUserListing);

        return `
          <article class="sales-box surface-card border border-subtle rounded-2xl overflow-hidden flex flex-col" data-id="${product.id}">
            <!-- Dedicated Photos Section inside Sales Box -->
            <div class="sales-photo-stage aspect-[4/3] group">
              <img
                src="${escapeHTML(currentPhoto.src)}"
                alt="${escapeHTML(product.name)}"
                data-action="view"
                class="main-photo w-full h-full object-cover cursor-pointer"
                loading="lazy"
              />

              <div class="absolute top-3 left-3 flex flex-col gap-1.5 pointer-events-none">
                ${pct > 0 ? `<span class="px-2.5 py-1 rounded-full badge-sale text-[10px] font-semibold tracking-wide">SALE -${pct}%</span>` : ""}
                ${isUserListed ? `<span class="px-2.5 py-1 rounded-full bg-[#1A241E]/85 text-white text-[10px] font-medium">Seller Listing</span>` : ""}
                ${!isUserListed && pct === 0 && product.badge ? `<span class="px-2.5 py-1 rounded-full bg-white/90 dark:bg-[#181F1B]/90 backdrop-blur border border-subtle text-[10px] font-medium text-ink">${escapeHTML(product.badge)}</span>` : ""}
              </div>

              <div class="absolute top-3 right-3 flex items-center gap-1.5">
                ${
                  ownerLoggedIn
                    ? `<button type="button" data-action="owner-edit" title="Edit photo & ₹ price"
                        class="h-8 px-2.5 rounded-full owner-badge text-[10px] font-semibold inline-flex items-center gap-1 shadow-sm">
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                        Edit
                      </button>`
                    : ""
                }
                <button type="button" data-action="wishlist" aria-label="Save ${escapeHTML(product.name)}"
                  class="w-8 h-8 rounded-full bg-white/90 dark:bg-[#181F1B]/90 backdrop-blur border border-subtle flex items-center justify-center transition-colors ${
                    isSaved ? "text-[#BA4E2A]" : "text-muted hover:text-ink"
                  }">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="${isSaved ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8">
                    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
                  </svg>
                </button>
              </div>

              <span class="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/55 backdrop-blur text-white text-[10px] font-medium tabular-nums pointer-events-none">
                ${safePhotoIdx + 1}/${photos.length} photos
              </span>

              ${
                photos.length > 1
                  ? `<div class="absolute bottom-2.5 left-2.5 flex items-center gap-1.5 bg-white/85 dark:bg-[#181F1B]/85 backdrop-blur rounded-full px-2 py-1 border border-subtle">
                      ${photos
                        .map(
                          (ph, i) => `
                          <button type="button" data-action="photo-thumb" data-photo-idx="${i}" title="${escapeHTML(ph.caption || "Photo " + (i + 1))}"
                            class="w-2 h-2 rounded-full transition-all ${
                              i === safePhotoIdx ? "bg-[#254E35] dark:bg-[#60A076] w-4" : "bg-[#1A241E]/25 dark:bg-white/30"
                            }" aria-label="Show photo ${i + 1}"></button>`
                        )
                        .join("")}
                    </div>`
                  : ""
              }
            </div>

            ${
              photos.length > 1
                ? `<div class="flex items-center gap-1.5 px-3.5 pt-3">
                    ${photos
                      .slice(0, 4)
                      .map(
                        (ph, i) => `
                        <button type="button" data-action="photo-thumb" data-photo-idx="${i}"
                          class="h-8 w-10 rounded-md overflow-hidden border transition-all ${
                            i === safePhotoIdx ? "border-[#254E35] ring-1 ring-[#254E35]/40 opacity-100" : "border-subtle opacity-65 hover:opacity-100"
                          }">
                          <img src="${escapeHTML(ph.src)}" alt="" class="w-full h-full object-cover" loading="lazy" />
                        </button>`
                      )
                      .join("")}
                    ${photos.length > 4 ? `<span class="text-[10px] text-muted pl-1">+${photos.length - 4}</span>` : ""}
                  </div>`
                : ""
            }

            <div class="p-4 flex-1 flex flex-col gap-3">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <p class="text-[10px] uppercase tracking-[0.16em] text-muted truncate">${escapeHTML(product.farm || "Ansari Vegetable's")}</p>
                  <h3 data-action="view" class="font-serif-editorial text-[17px] leading-snug text-ink mt-0.5 cursor-pointer hover:text-[#254E35] dark:hover:text-[#60A076] transition-colors truncate">
                    ${escapeHTML(product.name)}
                  </h3>
                </div>
                <div class="flex items-center gap-0.5 text-[11px] font-medium text-ink shrink-0 pt-0.5">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="#C49A45"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                  <span class="tabular-nums">${(product.rating || 5.0).toFixed(1)}</span>
                </div>
              </div>

              <div class="flex flex-wrap gap-1.5">
                ${weightOpts
                  .map(
                    (opt, wi) => `
                    <button type="button" data-action="weight" data-weight-idx="${wi}"
                      class="px-2.5 py-1 rounded-full text-[11px] border transition-colors ${
                        wi === activeWIdx
                          ? "bg-[#1A241E] text-white dark:bg-[#F2F1EC] dark:text-[#111613] border-transparent"
                          : "border-subtle text-muted hover:text-ink"
                      }">
                      ${escapeHTML(opt.label)}
                    </button>`
                  )
                  .join("")}
              </div>

              <div class="mt-auto pt-3 border-t border-subtle space-y-3">
                <div class="flex items-baseline justify-between gap-2">
                  <div class="flex items-baseline gap-2">
                    <span class="font-serif-editorial text-xl font-medium text-ink tabular-nums">${formatMoney(pricing.price)}</span>
                    ${
                      pricing.originalPrice && pricing.originalPrice > pricing.price
                        ? `<span class="text-xs text-muted line-through tabular-nums">${formatMoney(pricing.originalPrice)}</span>`
                        : ""
                    }
                  </div>
                  <span class="text-[11px] text-muted">${escapeHTML(pricing.label)}</span>
                </div>

                <div class="grid grid-cols-2 gap-2">
                  <button type="button" data-action="buy"
                    class="btn-buy py-2.5 rounded-full text-xs font-medium inline-flex items-center justify-center gap-1.5 min-h-[40px]">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
                    Buy
                  </button>
                  <button type="button" data-action="sale"
                    class="btn-sale py-2.5 rounded-full text-xs font-medium inline-flex items-center justify-center gap-1.5 min-h-[40px]">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>
                    Sale
                  </button>
                </div>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    grid.querySelectorAll(".sales-box").forEach((card) => {
      const id = card.dataset.id;
      card.addEventListener("click", (e) => {
        const trigger = e.target.closest("[data-action]");
        if (!trigger) return;
        const action = trigger.dataset.action;

        if (action === "photo-thumb") {
          cardPhotoIndex[id] = Number(trigger.dataset.photoIdx);
          renderProducts();
        } else if (action === "weight") {
          cardWeightIndex[id] = Number(trigger.dataset.weightIdx);
          renderProducts();
        } else if (action === "buy") {
          addToCart(id, cardWeightIndex[id] || 0, 1);
        } else if (action === "sale") {
          openSaleModal(id);
        } else if (action === "wishlist") {
          toggleWishlist(id);
        } else if (action === "view") {
          openProductModal(id);
        } else if (action === "owner-edit") {
          window.AnsariAuth?.openProductEditModal?.(id);
        }
      });
    });
  }

  // ---------- Wishlist ----------
  function toggleWishlist(id) {
    const idx = wishlist.indexOf(id);
    if (idx === -1) {
      wishlist.push(id);
      showToast("Saved to favorites");
    } else {
      wishlist.splice(idx, 1);
      showToast("Removed from favorites");
    }
    saveJSON(STORAGE_KEYS.wishlist, wishlist);
    updateWishlistUI();
    renderProducts();
  }

  function updateWishlistUI() {
    const badge = document.getElementById("wishlistBadge");
    if (badge) {
      badge.textContent = wishlist.length;
      badge.classList.toggle("hidden", wishlist.length === 0);
    }

    const container = document.getElementById("wishlistItems");
    if (wishlist.length === 0) {
      container.innerHTML = `<div class="text-center py-16 text-muted text-sm">No saved vegetables yet. Tap the heart on any box.</div>`;
      return;
    }

    container.innerHTML = wishlist
      .map((id) => {
        const p = findProduct(id);
        if (!p) return "";
        const photo = p.photos?.[0]?.src || DEFAULT_PHOTO;
        return `
          <div class="flex items-center gap-3 p-2.5 rounded-2xl border border-subtle surface-muted">
            <img src="${escapeHTML(photo)}" alt="${escapeHTML(p.name)}" class="w-16 h-14 rounded-xl object-cover shrink-0" />
            <div class="min-w-0 flex-1">
              <p class="font-serif-editorial text-sm text-ink truncate">${escapeHTML(p.name)}</p>
              <p class="text-xs text-muted tabular-nums">${formatMoney(p.price)} · ${escapeHTML(p.unit || "500g")}</p>
              <div class="flex gap-3 mt-1.5">
                <button type="button" data-w-buy="${p.id}" class="text-[11px] font-medium text-[#254E35] dark:text-[#60A076] hover:underline">Buy</button>
                <button type="button" data-w-rm="${p.id}" class="text-[11px] text-muted hover:text-red-500">Remove</button>
              </div>
            </div>
          </div>`;
      })
      .join("");

    container.querySelectorAll("[data-w-buy]").forEach((btn) => {
      btn.addEventListener("click", () => {
        addToCart(btn.dataset.wBuy, 0, 1);
        closeDrawer("wishlistDrawer");
        openCartDrawer();
      });
    });
    container.querySelectorAll("[data-w-rm]").forEach((btn) => {
      btn.addEventListener("click", () => toggleWishlist(btn.dataset.wRm));
    });
  }

  // ---------- Cart ----------
  function addToCart(id, weightIdx = 0, qty = 1, customDiscount = 0) {
    const product = findProduct(id);
    if (!product) return;
    const pricing = getActivePrice(product, weightIdx);
    const unitPrice = customDiscount > 0 ? Math.round(pricing.price * (1 - customDiscount)) : pricing.price;
    const key = `${id}__${pricing.label}__${customDiscount}`;

    const existing = cart.find((item) => item.key === key);
    if (existing) existing.qty += qty;
    else {
      cart.push({
        key,
        id,
        name: product.name,
        weight: pricing.label,
        price: unitPrice,
        qty,
        bundleDiscount: customDiscount,
        photo: product.photos?.[0]?.src || DEFAULT_PHOTO
      });
    }
    saveJSON(STORAGE_KEYS.cart, cart);
    updateCartUI();
    showToast(`Added ${qty}× ${product.name} (${pricing.label})`);
  }

  function updateCartUI() {
    const totalCount = cart.reduce((acc, item) => acc + item.qty, 0);
    document.getElementById("cartCount").textContent = totalCount;
    const mobileBadge = document.getElementById("mobileCartBadge");
    if (mobileBadge) {
      mobileBadge.textContent = totalCount;
      mobileBadge.classList.toggle("hidden", totalCount === 0);
    }
    document.getElementById("cartDrawerSub").textContent = `${totalCount} ${totalCount === 1 ? "item" : "items"} selected`;

    const list = document.getElementById("cartItems");
    if (cart.length === 0) {
      list.innerHTML = `
        <div class="text-center py-16 space-y-2">
          <p class="font-serif-editorial text-xl text-ink">Your basket is empty</p>
          <p class="text-xs text-muted">Browse fresh vegetables and tap Buy.</p>
        </div>`;
    } else {
      list.innerHTML = cart
        .map(
          (item) => `
          <div class="flex gap-3 p-3 rounded-2xl border border-subtle surface-muted">
            <img src="${escapeHTML(item.photo)}" alt="${escapeHTML(item.name)}" class="w-18 h-16 w-[72px] rounded-xl object-cover shrink-0" />
            <div class="flex-1 min-w-0">
              <div class="flex items-start justify-between gap-2">
                <p class="font-serif-editorial text-sm text-ink truncate">${escapeHTML(item.name)}</p>
                <button type="button" data-cart-rm="${escapeHTML(item.key)}" class="text-muted hover:text-red-500 text-sm leading-none px-1" aria-label="Remove item">×</button>
              </div>
              <p class="text-[11px] text-muted">${escapeHTML(item.weight)}${item.bundleDiscount > 0 ? ` · ${Math.round(item.bundleDiscount * 100)}% bulk off` : ""}</p>
              <div class="flex items-center justify-between mt-2">
                <div class="inline-flex items-center gap-2 rounded-full border border-subtle surface-card px-2 py-0.5">
                  <button type="button" data-cart-dec="${escapeHTML(item.key)}" class="w-6 h-6 text-xs text-muted hover:text-ink">−</button>
                  <span class="text-xs font-medium tabular-nums text-ink">${item.qty}</span>
                  <button type="button" data-cart-inc="${escapeHTML(item.key)}" class="w-6 h-6 text-xs text-muted hover:text-ink">+</button>
                </div>
                <span class="text-xs font-semibold tabular-nums text-ink">${formatMoney(item.price * item.qty)}</span>
              </div>
            </div>
          </div>`
        )
        .join("");

      list.querySelectorAll("[data-cart-inc]").forEach((b) =>
        b.addEventListener("click", () => {
          const it = cart.find((x) => x.key === b.dataset.cartInc);
          if (it) it.qty += 1;
          saveJSON(STORAGE_KEYS.cart, cart);
          updateCartUI();
        })
      );
      list.querySelectorAll("[data-cart-dec]").forEach((b) =>
        b.addEventListener("click", () => {
          const it = cart.find((x) => x.key === b.dataset.cartDec);
          if (it) {
            it.qty -= 1;
            if (it.qty <= 0) cart = cart.filter((x) => x.key !== it.key);
          }
          saveJSON(STORAGE_KEYS.cart, cart);
          updateCartUI();
        })
      );
      list.querySelectorAll("[data-cart-rm]").forEach((b) =>
        b.addEventListener("click", () => {
          cart = cart.filter((x) => x.key !== b.dataset.cartRm);
          saveJSON(STORAGE_KEYS.cart, cart);
          updateCartUI();
        })
      );
    }

    const subtotal = cart.reduce((acc, item) => acc + item.price * item.qty, 0);
    const discount = promoApplied ? Math.round(subtotal * 0.15) : 0;
    const afterDiscount = Math.max(0, subtotal - discount);
    const shipping = subtotal === 0 || afterDiscount >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
    const total = afterDiscount + shipping;

    document.getElementById("cartSubtotal").textContent = formatMoney(subtotal);
    document.getElementById("cartDiscount").textContent = "-" + formatMoney(discount);
    document.getElementById("discountRow").classList.toggle("hidden", !promoApplied || discount === 0);
    document.getElementById("cartShipping").textContent = shipping === 0 ? "Free" : formatMoney(shipping);
    document.getElementById("cartTotal").textContent = formatMoney(total);

    const progress = Math.min(100, Math.round((afterDiscount / FREE_SHIPPING_THRESHOLD) * 100));
    document.getElementById("shippingBar").style.width = progress + "%";
    document.getElementById("shippingPct").textContent = progress + "%";
    document.getElementById("shippingMsg").textContent =
      afterDiscount >= FREE_SHIPPING_THRESHOLD
        ? "Free zero-plastic delivery unlocked!"
        : `Add ${formatMoney(FREE_SHIPPING_THRESHOLD - afterDiscount)} more for free delivery`;
  }

  // ---------- Drawers ----------
  function openDrawer(id) {
    const el = document.getElementById(id);
    el.classList.remove("pointer-events-none");
    el.classList.add("drawer-open");
    el.setAttribute("aria-hidden", "false");
    const backdrop = el.querySelector("div[id$='Backdrop']");
    if (backdrop) backdrop.classList.add("opacity-100");
  }

  function closeDrawer(id) {
    const el = document.getElementById(id);
    el.classList.remove("drawer-open");
    el.setAttribute("aria-hidden", "true");
    const backdrop = el.querySelector("div[id$='Backdrop']");
    if (backdrop) backdrop.classList.remove("opacity-100");
    setTimeout(() => el.classList.add("pointer-events-none"), 300);
  }

  function openCartDrawer() {
    openDrawer("cartDrawer");
  }

  // ---------- Product Detail Modal ----------
  function openProductModal(id) {
    const p = findProduct(id);
    if (!p) return;
    const photos = p.photos && p.photos.length ? p.photos : [{ src: DEFAULT_PHOTO, caption: p.name }];
    let selectedPhoto = 0;
    let selectedWeight = cardWeightIndex[id] || 0;
    let qty = 1;

    const modal = document.getElementById("productModal");
    const body = document.getElementById("productModalBody");

    function render() {
      const pricing = getActivePrice(p, selectedWeight);
      const pct = discountPercent(p);
      const opts = p.weightOptions || [{ label: p.unit || "500g", mult: 1 }];

      body.innerHTML = `
        <div class="grid md:grid-cols-12">
          <div class="md:col-span-6 p-4 sm:p-5 surface-muted flex flex-col gap-3">
            <div class="aspect-[4/3] rounded-2xl overflow-hidden bg-white/50 dark:bg-black/20 relative">
              <img src="${escapeHTML(photos[selectedPhoto].src)}" alt="${escapeHTML(p.name)}" class="w-full h-full object-cover" />
              ${pct > 0 ? `<span class="absolute top-3 left-3 px-2.5 py-1 rounded-full badge-sale text-[10px] font-semibold">SALE -${pct}%</span>` : ""}
            </div>
            <div class="flex items-center justify-between text-[11px] text-muted px-1">
              <span>${escapeHTML(photos[selectedPhoto].caption || "Box photo")}</span>
              <span class="tabular-nums">${selectedPhoto + 1} / ${photos.length}</span>
            </div>
            <div class="grid grid-cols-4 gap-2">
              ${photos
                .map(
                  (ph, i) => `
                  <button type="button" data-m-photo="${i}"
                    class="rounded-xl overflow-hidden aspect-[4/3] border-2 transition-all ${
                      i === selectedPhoto ? "border-[#254E35]" : "border-transparent opacity-65 hover:opacity-100"
                    }">
                    <img src="${escapeHTML(ph.src)}" alt="" class="w-full h-full object-cover" />
                  </button>`
                )
                .join("")}
            </div>
          </div>

          <div class="md:col-span-6 p-5 sm:p-8 flex flex-col justify-between gap-5">
            <div class="space-y-3">
              <p class="text-[11px] uppercase tracking-[0.2em] text-muted">${escapeHTML(p.farm || "Ansari Vegetable's")} · ${escapeHTML(p.origin || "India")}</p>
              <h3 class="font-serif-editorial text-2xl sm:text-3xl font-light text-ink">${escapeHTML(p.name)}</h3>
              <p class="text-sm text-muted leading-relaxed">${escapeHTML(p.description || "Freshly harvested organic vegetables delivered daily.")}</p>

              <div class="grid grid-cols-3 gap-2 pt-2">
                <div class="p-2.5 rounded-xl surface-muted border border-subtle">
                  <p class="text-[9px] uppercase tracking-wider text-muted">Freshness</p>
                  <p class="text-[11px] font-medium text-ink mt-0.5">${escapeHTML(p.freshness || "Today")}</p>
                </div>
                <div class="p-2.5 rounded-xl surface-muted border border-subtle">
                  <p class="text-[9px] uppercase tracking-wider text-muted">Nutrition</p>
                  <p class="text-[11px] font-medium text-ink mt-0.5">${escapeHTML(p.calories || "Natural")}</p>
                </div>
                <div class="p-2.5 rounded-xl surface-muted border border-subtle">
                  <p class="text-[9px] uppercase tracking-wider text-muted">Shelf Life</p>
                  <p class="text-[11px] font-medium text-ink mt-0.5">${escapeHTML(p.shelfLife || "5–7 days")}</p>
                </div>
              </div>

              <div class="pt-2">
                <p class="text-[11px] text-muted mb-2">Pack Size</p>
                <div class="flex flex-wrap gap-2">
                  ${opts
                    .map(
                      (o, wi) => `
                      <button type="button" data-m-weight="${wi}"
                        class="px-3.5 py-1.5 rounded-full text-xs border transition-colors ${
                          wi === selectedWeight ? "bg-[#1A241E] text-white dark:bg-[#F2F1EC] dark:text-[#111613] border-transparent" : "border-subtle text-muted hover:text-ink"
                        }">${escapeHTML(o.label)}</button>`
                    )
                    .join("")}
                </div>
              </div>
            </div>

            <div class="space-y-4 pt-4 border-t border-subtle">
              <div class="flex items-center justify-between">
                <div class="flex items-baseline gap-2.5">
                  <span class="font-serif-editorial text-3xl text-ink tabular-nums">${formatMoney(pricing.price * qty)}</span>
                  ${pricing.originalPrice ? `<span class="text-sm text-muted line-through tabular-nums">${formatMoney(pricing.originalPrice * qty)}</span>` : ""}
                </div>
                <div class="inline-flex items-center gap-3 rounded-full border border-subtle px-3 py-1">
                  <button type="button" data-m-dec class="text-muted hover:text-ink">−</button>
                  <span class="text-xs font-medium tabular-nums text-ink">${qty}</span>
                  <button type="button" data-m-inc class="text-muted hover:text-ink">+</button>
                </div>
              </div>

              <div class="grid grid-cols-2 gap-2.5">
                <button type="button" data-m-buy class="btn-buy py-3 rounded-full text-sm font-medium min-h-[44px]">Buy Now</button>
                <button type="button" data-m-sale class="btn-sale py-3 rounded-full text-sm font-medium min-h-[44px]">Sale / Bulk</button>
              </div>
            </div>
          </div>
        </div>
      `;

      body.querySelectorAll("[data-m-photo]").forEach((b) =>
        b.addEventListener("click", () => {
          selectedPhoto = Number(b.dataset.mPhoto);
          render();
        })
      );
      body.querySelectorAll("[data-m-weight]").forEach((b) =>
        b.addEventListener("click", () => {
          selectedWeight = Number(b.dataset.mWeight);
          render();
        })
      );
      body.querySelector("[data-m-inc]").addEventListener("click", () => {
        qty += 1;
        render();
      });
      body.querySelector("[data-m-dec]").addEventListener("click", () => {
        qty = Math.max(1, qty - 1);
        render();
      });
      body.querySelector("[data-m-buy]").addEventListener("click", () => {
        addToCart(id, selectedWeight, qty);
        modal.classList.remove("active");
        openCartDrawer();
      });
      body.querySelector("[data-m-sale]").addEventListener("click", () => {
        modal.classList.remove("active");
        openSaleModal(id);
      });
    }

    render();
    modal.classList.add("active");
  }

  // ---------- Sale Offer / Wholesale Bulk Modal ----------
  function openSaleModal(id) {
    const p = findProduct(id);
    if (!p) return;
    const modal = document.getElementById("saleModal");
    const body = document.getElementById("saleModalBody");
    const photo = p.photos?.[0]?.src || DEFAULT_PHOTO;

    body.innerHTML = `
      <div class="p-5 sm:p-7 space-y-5">
        <div class="flex items-center gap-3.5 pr-8">
          <img src="${escapeHTML(photo)}" alt="${escapeHTML(p.name)}" class="w-16 h-14 rounded-xl object-cover border border-subtle shrink-0" />
          <div>
            <span class="px-2 py-0.5 rounded-full badge-sale-soft text-[10px] font-semibold uppercase tracking-wider">Sale Options (₹)</span>
            <h3 class="font-serif-editorial text-xl text-ink mt-1">${escapeHTML(p.name)}</h3>
          </div>
        </div>

        <div class="space-y-2.5">
          <p class="text-xs font-medium text-muted">Buy Wholesale Bundle Sale</p>
          ${WHOLESALE_TIERS.map((tier) => {
            const unitDisc = Math.round(p.price * (1 - tier.discount));
            const totalTier = unitDisc * tier.qty;
            return `
              <button type="button" data-tier-qty="${tier.qty}" data-tier-disc="${tier.discount}"
                class="w-full p-3.5 rounded-2xl border border-subtle surface-muted hover:border-[#254E35] transition-all flex items-center justify-between text-left">
                <div>
                  <p class="text-sm font-medium text-ink">${escapeHTML(tier.label)}</p>
                  <p class="text-[11px] text-muted">${formatMoney(unitDisc)} per pack · Save ${Math.round(tier.discount * 100)}%</p>
                </div>
                <span class="font-serif-editorial text-lg text-[#254E35] dark:text-[#60A076] tabular-nums">${formatMoney(totalTier)}</span>
              </button>`;
          }).join("")}
        </div>

        <div class="pt-4 border-t border-subtle space-y-2.5">
          ${
            window.AnsariAuth?.isOwner?.()
              ? `<button type="button" id="saleEditOwnerBtn" class="w-full owner-badge py-2.5 rounded-full text-xs font-medium min-h-[40px]">Owner: Edit Photo / ₹ Price</button>`
              : ""
          }
          <button type="button" id="prefillSellBtn" class="w-full btn-sale py-3 rounded-full text-sm font-medium inline-flex items-center justify-center gap-2 min-h-[44px]">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
            Sell Similar Harvest (Upload Photos)
          </button>
        </div>
      </div>
    `;

    body.querySelectorAll("[data-tier-qty]").forEach((btn) => {
      btn.addEventListener("click", () => {
        addToCart(id, 0, Number(btn.dataset.tierQty), Number(btn.dataset.tierDisc));
        modal.classList.remove("active");
        openCartDrawer();
      });
    });

    const ownerBtn = body.querySelector("#saleEditOwnerBtn");
    if (ownerBtn) {
      ownerBtn.addEventListener("click", () => {
        modal.classList.remove("active");
        window.AnsariAuth.openProductEditModal(id);
      });
    }

    body.querySelector("#prefillSellBtn").addEventListener("click", () => {
      modal.classList.remove("active");
      document.getElementById("sellName").value = p.name;
      document.getElementById("sellCategory").value = p.category || "leafy";
      document.getElementById("sellPrice").value = p.price;
      document.getElementById("sellOriginalPrice").value = p.originalPrice || "";
      document.getElementById("sellUnit").value = p.unit || "500g";
      document.getElementById("sellOrigin").value = p.origin || "";
      document.getElementById("sellDesc").value = p.description || "";
      studioPhotos = (p.photos || []).slice(0, 4).map((x) => ({ ...x }));
      renderStudioPhotos();
      renderLivePreview();
      document.getElementById("sell-studio").scrollIntoView({ behavior: "smooth" });
      showToast("Pre-filled Sell Studio — upload photos & publish", "sale");
    });

    modal.classList.add("active");
  }

  // ---------- Checkout Modal (India UPI / COD + Saved to Orders Ledger) ----------
  function openCheckoutModal() {
    if (cart.length === 0) {
      showToast("Add vegetables to your basket first", "error");
      return;
    }
    const sess = window.AnsariAuth?.getSession?.();
    const subtotal = cart.reduce((a, i) => a + i.price * i.qty, 0);
    const discount = promoApplied ? Math.round(subtotal * 0.15) : 0;
    const afterDiscount = Math.max(0, subtotal - discount);
    const shipping = afterDiscount >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
    const total = afterDiscount + shipping;

    const modal = document.getElementById("checkoutModal");
    const body = document.getElementById("checkoutModalBody");

    body.innerHTML = `
      <form id="checkoutForm" class="p-5 sm:p-8 space-y-4">
        <div class="pr-8">
          <p class="text-[10px] uppercase tracking-[0.22em] text-muted">Ansari Vegetable's · India Checkout</p>
          <h3 class="font-serif-editorial text-2xl text-ink mt-1">Complete Your Order</h3>
        </div>

        <div class="space-y-3">
          <div>
            <label class="block text-xs text-muted mb-1">Full Name *</label>
            <input name="customerName" required type="text" value="${escapeHTML(sess?.name || "")}" placeholder="Priya Sharma" class="w-full h-10 px-3.5 rounded-xl border border-subtle surface-muted text-sm text-ink" />
          </div>
          <div>
            <label class="block text-xs text-muted mb-1">Mobile Number (+91) *</label>
            <input name="phone" required type="tel" value="${escapeHTML(sess?.phone || "")}" placeholder="+91 98765 43210" class="w-full h-10 px-3.5 rounded-xl border border-subtle surface-muted text-sm text-ink" />
          </div>
          <div>
            <label class="block text-xs text-muted mb-1">Delivery Address (India) *</label>
            <input name="address" required type="text" placeholder="Flat 4B, MG Road, Indiranagar, Bengaluru" class="w-full h-10 px-3.5 rounded-xl border border-subtle surface-muted text-sm text-ink" />
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs text-muted mb-1">Delivery Slot</label>
              <select name="slot" class="w-full h-10 px-3 rounded-xl border border-subtle surface-muted text-sm text-ink">
                <option>Tomorrow · 6–9 AM</option>
                <option>Tomorrow · 10–1 PM</option>
                <option>Same-Day Evening</option>
              </select>
            </div>
            <div>
              <label class="block text-xs text-muted mb-1">Payment Method</label>
              <select name="payment" class="w-full h-10 px-3 rounded-xl border border-subtle surface-muted text-sm text-ink">
                <option>UPI (GPay / PhonePe / Paytm)</option>
                <option>Cash on Delivery (COD)</option>
                <option>Card on Delivery</option>
              </select>
            </div>
          </div>
        </div>

        <div class="p-4 rounded-2xl surface-muted border border-subtle flex items-center justify-between">
          <span class="text-sm text-muted">Total Payable</span>
          <span class="font-serif-editorial text-2xl text-ink tabular-nums">${formatMoney(total)}</span>
        </div>

        <button type="submit" class="w-full btn-buy py-3 rounded-full text-sm font-medium min-h-[44px]">
          Confirm &amp; Buy (${formatMoney(total)})
        </button>
      </form>
    `;

    body.querySelector("#checkoutForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const orderId = "ANS-" + Math.floor(100000 + Math.random() * 900000);
      const summary = cart.map((i) => `${i.qty}× ${i.name}`).join(", ");
      const orderRecord = {
        orderId,
        customerUserId: sess?.userId || "guest",
        customerName: e.target.customerName.value.trim(),
        phone: e.target.phone.value.trim(),
        address: e.target.address.value.trim(),
        slot: e.target.slot.value,
        payment: e.target.payment.value,
        itemsSummary: summary,
        total,
        createdAt: new Date().toISOString()
      };
      orders.unshift(orderRecord);
      saveJSON(STORAGE_KEYS.orders, orders);

      body.innerHTML = `
        <div class="p-7 text-center space-y-4">
          <div class="w-14 h-14 rounded-full bg-[#254E35]/12 text-[#254E35] dark:text-[#60A076] mx-auto flex items-center justify-center">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
          </div>
          <h3 class="font-serif-editorial text-3xl text-ink">Order Confirmed</h3>
          <p class="text-sm text-muted max-w-xs mx-auto">Thank you for shopping at Ansari Vegetable's. Fresh morning harvest will be packed for delivery.</p>
          <p class="inline-block px-4 py-1.5 rounded-full surface-muted border border-subtle text-xs font-mono text-ink">${orderId} · ${formatMoney(total)}</p>
          <div class="pt-3">
            <button type="button" id="doneOrderBtn" class="btn-buy px-8 py-2.5 rounded-full text-sm font-medium min-h-[44px]">Continue Shopping</button>
          </div>
        </div>
      `;
      cart = [];
      promoApplied = false;
      saveJSON(STORAGE_KEYS.cart, cart);
      updateCartUI();
      closeDrawer("cartDrawer");
      body.querySelector("#doneOrderBtn").addEventListener("click", () => modal.classList.remove("active"));
    });

    modal.classList.add("active");
  }

  // ---------- Sell Studio ----------
  function initSellStudio() {
    const dropzone = document.getElementById("photoDropzone");
    const fileInput = document.getElementById("photoFileInput");
    const urlInput = document.getElementById("photoUrlInput");
    const addUrlBtn = document.getElementById("addPhotoUrlBtn");
    const form = document.getElementById("sellForm");

    dropzone.addEventListener("click", () => fileInput.click());
    ["dragenter", "dragover"].forEach((ev) =>
      dropzone.addEventListener(ev, (e) => {
        e.preventDefault();
        dropzone.classList.add("dragover");
      })
    );
    ["dragleave", "drop"].forEach((ev) =>
      dropzone.addEventListener(ev, (e) => {
        e.preventDefault();
        dropzone.classList.remove("dragover");
      })
    );
    dropzone.addEventListener("drop", (e) => handleFiles(e.dataTransfer.files));
    fileInput.addEventListener("change", () => {
      handleFiles(fileInput.files);
      fileInput.value = "";
    });

    addUrlBtn.addEventListener("click", () => {
      const url = urlInput.value.trim();
      if (!url) return;
      if (studioPhotos.length >= 6) {
        showToast("Maximum 6 photos per sales box", "error");
        return;
      }
      studioPhotos.push({ src: url, caption: "Added photo URL" });
      urlInput.value = "";
      renderStudioPhotos();
      renderLivePreview();
      showToast("Photo added to sales box");
    });

    function handleFiles(fileList) {
      const files = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
      if (!files.length) return;
      files.forEach((file) => {
        if (studioPhotos.length >= 6) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          studioPhotos.push({ src: ev.target.result, caption: file.name.replace(/\.[^.]+$/, "") });
          renderStudioPhotos();
          renderLivePreview();
        };
        reader.readAsDataURL(file);
      });
      showToast(`Added ${files.length} photo${files.length > 1 ? "s" : ""}`);
    }

    ["sellName", "sellCategory", "sellFarm", "sellPrice", "sellOriginalPrice", "sellUnit", "sellOrigin", "sellDesc"].forEach(
      (id) => document.getElementById(id).addEventListener("input", renderLivePreview)
    );

    document.getElementById("clearSellFormBtn").addEventListener("click", () => {
      form.reset();
      studioPhotos = [{ src: DEFAULT_PHOTO, caption: "Morning Harvest Bowl" }];
      renderStudioPhotos();
      renderLivePreview();
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("sellName").value.trim();
      const price = Math.round(parseFloat(document.getElementById("sellPrice").value));
      const origRaw = Math.round(parseFloat(document.getElementById("sellOriginalPrice").value));
      const originalPrice = !isNaN(origRaw) && origRaw > price ? origRaw : null;

      if (!name || isNaN(price) || price <= 0) {
        showToast("Enter a valid produce title and ₹ price", "error");
        return;
      }

      const unit = document.getElementById("sellUnit").value.trim() || "500g";
      const newProduct = {
        id: "user-" + Date.now(),
        name,
        category: document.getElementById("sellCategory").value,
        farm: document.getElementById("sellFarm").value.trim() || "Ansari Partner Farm",
        origin: document.getElementById("sellOrigin").value.trim() || "India",
        price,
        originalPrice,
        unit,
        weightOptions: [
          { label: unit, mult: 1 },
          { label: "Double Pack", mult: 1.85 }
        ],
        badge: "New Harvest",
        organic: true,
        onSale: Boolean(originalPrice),
        rating: 5.0,
        reviews: 1,
        freshness: "Listed just now",
        calories: "Fresh produce",
        shelfLife: "5–7 days cool",
        description:
          document.getElementById("sellDesc").value.trim() ||
          "Fresh farm harvest listed directly with real box photos.",
        photos: studioPhotos.length
          ? studioPhotos.map((x) => ({ ...x }))
          : [{ src: DEFAULT_PHOTO, caption: name }],
        isUserListing: true
      };

      userProducts.unshift(newProduct);
      saveJSON(STORAGE_KEYS.userProducts, userProducts);
      activeCategory = "all";
      searchQuery = "";
      document.getElementById("searchInput").value = "";
      renderCategoryBoxes();
      renderCategories();
      renderProducts();

      form.reset();
      studioPhotos = [{ src: DEFAULT_PHOTO, caption: "Morning Harvest Bowl" }];
      renderStudioPhotos();
      renderLivePreview();

      showToast(`Published "${newProduct.name}" at ${formatMoney(price)}!`, "sale");
      document.getElementById("market").scrollIntoView({ behavior: "smooth" });
    });

    renderStudioPhotos();
    renderContentPhotoPicker();
    renderLivePreview();
  }

  function renderStudioPhotos() {
    const wrap = document.getElementById("uploadedPhotosList");
    document.getElementById("uploadCountLabel").textContent = `${studioPhotos.length} / 6 photos`;
    const slots = [];
    for (let idx = 0; idx < 6; idx++) {
      const ph = studioPhotos[idx];
      if (ph) {
        slots.push(`
          <div class="relative rounded-xl overflow-hidden aspect-square border ${idx === 0 ? "border-2 border-[#254E35]" : "border-subtle"} group surface-muted">
            <img src="${escapeHTML(ph.src)}" alt="${escapeHTML(ph.caption)}" class="w-full h-full object-cover" />
            ${
              idx === 0
                ? `<span class="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-[#254E35] text-white text-[9px] font-medium">Cover</span>`
                : `<button type="button" data-p-cover="${idx}" class="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/60 text-white text-[9px]">Cover</button>`
            }
            <button type="button" data-p-del="${idx}" class="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/65 text-white text-[11px] flex items-center justify-center" aria-label="Remove photo">×</button>
          </div>`);
      } else {
        slots.push(`
          <button type="button" data-p-add class="rounded-xl aspect-square border border-dashed border-subtle surface-muted flex flex-col items-center justify-center text-muted hover:text-ink hover:border-[#254E35] transition-colors">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
            <span class="text-[9px] mt-1">Photo ${idx + 1}</span>
          </button>`);
      }
    }
    wrap.innerHTML = slots.join("");

    wrap.querySelectorAll("[data-p-cover]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const i = Number(btn.dataset.pCover);
        const [item] = studioPhotos.splice(i, 1);
        studioPhotos.unshift(item);
        renderStudioPhotos();
        renderLivePreview();
      })
    );
    wrap.querySelectorAll("[data-p-del]").forEach((btn) =>
      btn.addEventListener("click", () => {
        studioPhotos.splice(Number(btn.dataset.pDel), 1);
        renderStudioPhotos();
        renderLivePreview();
      })
    );
    wrap.querySelectorAll("[data-p-add]").forEach((btn) =>
      btn.addEventListener("click", () => document.getElementById("photoFileInput").click())
    );
  }

  function renderContentPhotoPicker() {
    const picker = document.getElementById("contentPhotoPicker");
    picker.innerHTML = CONTENT_LIBRARY_PHOTOS.map(
      (ph, idx) => `
        <button type="button" data-lib-idx="${idx}" title="Add ${escapeHTML(ph.caption)}"
          class="group relative rounded-lg overflow-hidden aspect-[4/3] border border-subtle hover:border-[#254E35] transition-all surface-muted">
          <img src="${escapeHTML(ph.src)}" alt="${escapeHTML(ph.caption)}" class="w-full h-full object-cover" loading="lazy" />
          <span class="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
            <span class="opacity-0 group-hover:opacity-100 text-white text-[10px] font-medium">+ Add</span>
          </span>
        </button>`
    ).join("");

    picker.querySelectorAll("[data-lib-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (studioPhotos.length >= 6) {
          showToast("Maximum 6 photos per sales box", "error");
          return;
        }
        const ph = CONTENT_LIBRARY_PHOTOS[Number(btn.dataset.libIdx)];
        studioPhotos.push({ src: ph.src, caption: ph.caption });
        renderStudioPhotos();
        renderLivePreview();
        showToast(`Added "${ph.caption}"`);
      });
    });
  }

  function renderLivePreview() {
    const preview = document.getElementById("livePreviewCard");
    const name = document.getElementById("sellName").value.trim() || "Heirloom Farm Box";
    const farm = document.getElementById("sellFarm").value.trim() || "Ansari Vegetable's";
    const price = parseFloat(document.getElementById("sellPrice").value) || 60;
    const orig = parseFloat(document.getElementById("sellOriginalPrice").value);
    const unit = document.getElementById("sellUnit").value.trim() || "500g";
    const pct = !isNaN(orig) && orig > price ? Math.round(((orig - price) / orig) * 100) : 0;
    const cover = studioPhotos[0]?.src || DEFAULT_PHOTO;

    preview.innerHTML = `
      <div class="sales-photo-stage aspect-[4/3]">
        <img src="${escapeHTML(cover)}" alt="Preview" class="w-full h-full object-cover" />
        ${pct > 0 ? `<span class="absolute top-3 left-3 px-2.5 py-1 rounded-full badge-sale text-[10px] font-semibold">SALE -${pct}%</span>` : `<span class="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white/90 dark:bg-[#181F1B]/90 text-[10px] font-medium text-ink border border-subtle">Live Preview</span>`}
        <span class="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/55 text-white text-[10px] tabular-nums">
          ${studioPhotos.length || 1} photo${studioPhotos.length === 1 ? "" : "s"}
        </span>
      </div>
      ${
        studioPhotos.length > 1
          ? `<div class="flex gap-1.5 px-4 pt-3">
              ${studioPhotos
                .slice(0, 5)
                .map(
                  (ph, i) => `
                  <div class="w-10 h-8 rounded-md overflow-hidden border ${i === 0 ? "border-[#254E35]" : "border-subtle opacity-70"}">
                    <img src="${escapeHTML(ph.src)}" alt="" class="w-full h-full object-cover" />
                  </div>`
                )
                .join("")}
            </div>`
          : ""
      }
      <div class="p-5 space-y-4">
        <div>
          <p class="text-[10px] uppercase tracking-[0.18em] text-muted">${escapeHTML(farm)}</p>
          <h4 class="font-serif-editorial text-xl text-ink mt-0.5">${escapeHTML(name)}</h4>
        </div>
        <div class="flex items-baseline justify-between pt-3 border-t border-subtle">
          <div class="flex items-baseline gap-2">
            <span class="font-serif-editorial text-2xl text-ink tabular-nums">${formatMoney(price)}</span>
            ${pct > 0 ? `<span class="text-xs text-muted line-through tabular-nums">${formatMoney(orig)}</span>` : ""}
          </div>
          <span class="text-xs text-muted">${escapeHTML(unit)}</span>
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <span class="btn-buy py-2.5 rounded-full text-xs font-medium text-center">Buy</span>
          <span class="btn-sale py-2.5 rounded-full text-xs font-medium text-center">Sale</span>
        </div>
      </div>
    `;
  }

  // ---------- Global Events ----------
  function initEvents() {
    document.getElementById("searchInput").addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderProducts();
    });
    document.getElementById("sortSelect").addEventListener("change", (e) => {
      sortMode = e.target.value;
      renderProducts();
    });
    document.getElementById("resetFiltersBtn").addEventListener("click", () => {
      activeCategory = "all";
      searchQuery = "";
      sortMode = "featured";
      document.getElementById("searchInput").value = "";
      document.getElementById("sortSelect").value = "featured";
      renderCategoryBoxes();
      renderCategories();
      renderProducts();
    });

    document.getElementById("cartOpenBtn").addEventListener("click", () => openDrawer("cartDrawer"));
    document.getElementById("mobileCartBtn")?.addEventListener("click", () => openDrawer("cartDrawer"));
    document.getElementById("cartCloseBtn").addEventListener("click", () => closeDrawer("cartDrawer"));
    document.getElementById("cartBackdrop").addEventListener("click", () => closeDrawer("cartDrawer"));

    document.getElementById("wishlistOpenBtn")?.addEventListener("click", () => openDrawer("wishlistDrawer"));
    document.getElementById("wishlistCloseBtn").addEventListener("click", () => closeDrawer("wishlistDrawer"));
    document.getElementById("wishlistBackdrop").addEventListener("click", () => closeDrawer("wishlistDrawer"));

    document.getElementById("promoForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const code = document.getElementById("promoInput").value.trim().toUpperCase();
      if (code === "FRESH15") {
        promoApplied = true;
        updateCartUI();
        showToast("Promo FRESH15 applied — 15% off!", "sale");
      } else {
        showToast("Invalid code — try FRESH15", "error");
      }
    });

    document.getElementById("checkoutOpenBtn").addEventListener("click", openCheckoutModal);
    document.getElementById("checkoutModalClose").addEventListener("click", () =>
      document.getElementById("checkoutModal").classList.remove("active")
    );
    document.getElementById("productModalClose").addEventListener("click", () =>
      document.getElementById("productModal").classList.remove("active")
    );
    document.getElementById("saleModalClose").addEventListener("click", () =>
      document.getElementById("saleModal").classList.remove("active")
    );

    ["productModal", "saleModal", "checkoutModal"].forEach((id) => {
      const m = document.getElementById(id);
      m.addEventListener("click", (e) => {
        if (e.target === m) m.classList.remove("active");
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeDrawer("cartDrawer");
        closeDrawer("wishlistDrawer");
        ["productModal", "saleModal", "checkoutModal"].forEach((id) =>
          document.getElementById(id).classList.remove("active")
        );
      }
    });

    document.getElementById("newsletterForm").addEventListener("submit", (e) => {
      e.preventDefault();
      e.target.reset();
      showToast("Subscribed to Ansari Vegetable's daily ₹ rates!");
    });
  }

  // ---------- Bridge for auth-admin.js ----------
  window.AnsariStore = {
    allProducts,
    findProduct,
    updateProduct,
    deleteProductById,
    resetCatalog,
    renderProducts,
    showToast,
    formatMoney,
    escapeHTML,
    getOrders: () => orders
  };

  // ---------- Boot ----------
  initTheme();
  initHeroAndFeatured();
  renderCategoryBoxes();
  renderCategories();
  renderProducts();
  updateCartUI();
  updateWishlistUI();
  initSellStudio();
  initEvents();
})();
