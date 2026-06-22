/* ============================================================
   app.js — Customer Storefront Core Logic
   E-Commerce WhatsApp Checkout Engine
   ============================================================ */

'use strict';

/* ──────────────────────────────────────────────────────────
   STATE
──────────────────────────────────────────────────────────── */

const State = {
  cart: [],                   // { product, qty }
  appliedCoupon: null,        // { code, type:'percent'|'fixed', value }
  selectedPaymentMethod: null,// { name, feePercent }
  activeCategoryId: null,
  activeSubcategoryId: null,
  searchQuery: '',
  heroInterval: null,
  heroCurrentSlide: 0,
  productDetailQty: 1,
  currentProductForModal: null,
};

/* ──────────────────────────────────────────────────────────
   LOCAL STORAGE HELPERS
──────────────────────────────────────────────────────────── */

const LS = {
  get: (key, fallback = null) => {
    try {
      const raw = localStorage.getItem(key);
      return raw !== null ? JSON.parse(raw) : fallback;
    } catch { return fallback; }
  },
  set: (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  },
};

/* ──────────────────────────────────────────────────────────
   DATA ACCESS  (reads from admin-managed localStorage keys)
──────────────────────────────────────────────────────────── */

const DB = {
  settings:       () => LS.get('shop_settings', defaultSettings()),
  categories:     () => LS.get('shop_categories', []),
  subcategories:  () => LS.get('shop_subcategories', []),
  products:       () => LS.get('shop_products', []),
  coupons:        () => LS.get('shop_coupons', []),
  paymentMethods: () => LS.get('shop_payment_methods', []),
  banners:        () => LS.get('shop_banners', []),
  promos:         () => LS.get('shop_promos', []),
};

function defaultSettings() {
  return {
    storeName:      'MyShop',
    storeLogo:      '',
    storeTagline:   'Premium products delivered fast.',
    announcementText: '',
    whatsappNumber: '1234567890',
    currency:       '$',
    minFee:         2,
    footerDesc:     'Your favourite online destination for premium products delivered fast.',
    footerCopyright:'© 2025 MyShop. All rights reserved.',
    footerContact:  '',
  };
}

/* ──────────────────────────────────────────────────────────
   CURRENCY FORMATTER
──────────────────────────────────────────────────────────── */

function fmt(amount) {
  const cur = DB.settings().currency || '$';
  return `${cur}${Number(amount).toFixed(2)}`;
}

/* ──────────────────────────────────────────────────────────
   TOAST
──────────────────────────────────────────────────────────── */

function toast(msg, type = 'default', icon = '') {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = icon
    ? `${icon}<span>${msg}</span>`
    : `<span>${msg}</span>`;
  container.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

/* ──────────────────────────────────────────────────────────
   MODAL / DRAWER HELPERS
──────────────────────────────────────────────────────────── */

function openDrawer() {
  document.getElementById('cart-drawer').classList.add('open');
  document.getElementById('drawer-overlay').classList.add('open');
  document.body.classList.add('no-scroll');
}

function closeDrawer() {
  document.getElementById('cart-drawer').classList.remove('open');
  document.getElementById('drawer-overlay').classList.remove('open');
  document.body.classList.remove('no-scroll');
}

function openModal(id) {
  document.getElementById(id).classList.add('open');
  document.body.classList.add('no-scroll');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
  document.body.classList.remove('no-scroll');
}

/* ──────────────────────────────────────────────────────────
   CART CALCULATIONS
──────────────────────────────────────────────────────────── */

function cartSubtotal() {
  return State.cart.reduce((sum, item) => sum + (item.product.price * item.qty), 0);
}

function couponDiscount(subtotal) {
  if (!State.appliedCoupon) return 0;
  const c = State.appliedCoupon;
  if (c.type === 'percent') return subtotal * (c.value / 100);
  if (c.type === 'fixed')   return Math.min(c.value, subtotal);
  return 0;
}

function paymentFee(subtotalAfterDiscount) {
  const settings = DB.settings();
  const method   = State.selectedPaymentMethod;
  if (!method) return 0;
  const calculated = subtotalAfterDiscount * (method.feePercent / 100);
  const minFee     = parseFloat(settings.minFee) || 0;
  return calculated < minFee ? minFee : calculated;
}

function cartCount() {
  return State.cart.reduce((s, i) => s + i.qty, 0);
}

/* ──────────────────────────────────────────────────────────
   CART RENDERING
──────────────────────────────────────────────────────────── */

function renderCart() {
  const list     = document.getElementById('cart-items-list');
  const empty    = document.getElementById('cart-empty-state');
  const footer   = document.getElementById('cart-footer');
  const badge    = document.getElementById('cart-badge');
  const cnt      = cartCount();
  const subtotal = cartSubtotal();
  const discount = couponDiscount(subtotal);
  const total    = subtotal - discount;

  // Badge
  if (cnt > 0) {
    badge.style.display = 'flex';
    badge.textContent   = cnt > 99 ? '99+' : cnt;
  } else {
    badge.style.display = 'none';
  }

  // Empty state
  if (State.cart.length === 0) {
    while (list.firstChild) list.removeChild(list.firstChild);
    list.appendChild(empty);
    empty.style.display = 'flex';
    footer.style.display = 'none';
    return;
  }

  empty.style.display  = 'none';
  footer.style.display = 'block';

  // Build items HTML
  const html = State.cart.map((item, idx) => {
    const imgSrc = item.product.image || placeholderImg(item.product.name);
    return `
      <div class="cart-item">
        <img class="cart-item-img" src="${escAttr(imgSrc)}" alt="${escAttr(item.product.name)}" onerror="this.src='${placeholderImg(item.product.name)}'" />
        <div class="cart-item-info">
          <div class="cart-item-name">${esc(item.product.name)}</div>
          <div class="cart-item-price">${fmt(item.product.price)}</div>
          <div class="qty-control">
            <button class="qty-btn" onclick="cartUpdateQty(${idx}, -1)" aria-label="Decrease">−</button>
            <span class="qty-value">${item.qty}</span>
            <button class="qty-btn" onclick="cartUpdateQty(${idx}, 1)" aria-label="Increase">+</button>
          </div>
        </div>
        <button class="cart-item-remove" onclick="cartRemove(${idx})" aria-label="Remove ${esc(item.product.name)}">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>`;
  }).join('');

  list.innerHTML = html;

  // Totals
  document.getElementById('cart-subtotal').textContent = fmt(subtotal);

  const discountRow = document.getElementById('cart-discount-row');
  if (discount > 0) {
    discountRow.style.display = 'flex';
    document.getElementById('cart-discount-amount').textContent = `-${fmt(discount)}`;
  } else {
    discountRow.style.display = 'none';
  }

  document.getElementById('cart-total').textContent = fmt(total);
}

function cartUpdateQty(idx, delta) {
  const item = State.cart[idx];
  if (!item) return;
  item.qty = Math.max(1, item.qty + delta);
  renderCart();
}

function cartRemove(idx) {
  State.cart.splice(idx, 1);
  saveCart();
  renderCart();
  toast('Item removed', 'default', svgIcon('trash'));
}

function cartAddProduct(product, qty = 1) {
  const existing = State.cart.find(i => i.product.id === product.id);
  if (existing) {
    existing.qty += qty;
  } else {
    State.cart.push({ product, qty });
  }
  saveCart();
  renderCart();
}

function saveCart() {
  LS.set('shop_cart', State.cart.map(i => ({ productId: i.product.id, qty: i.qty })));
}

function loadCart() {
  const saved    = LS.get('shop_cart', []);
  const products = DB.products();
  State.cart = [];
  saved.forEach(s => {
    const product = products.find(p => p.id === s.productId);
    if (product) State.cart.push({ product, qty: s.qty });
  });
}

/* ──────────────────────────────────────────────────────────
   COUPON LOGIC
──────────────────────────────────────────────────────────── */

function applyCoupon() {
  const code    = (document.getElementById('coupon-input').value || '').trim().toUpperCase();
  const msgEl   = document.getElementById('coupon-msg');
  const coupons = DB.coupons();

  const found = coupons.find(c => c.code.toUpperCase() === code && c.active);

  if (!code) {
    msgEl.className = 'coupon-msg error';
    msgEl.textContent = 'Please enter a coupon code.';
    return;
  }

  if (found) {
    State.appliedCoupon = found;
    msgEl.className     = 'coupon-msg success';
    const label = found.type === 'percent'
      ? `${found.value}% off`
      : `${fmt(found.value)} off`;
    msgEl.textContent = `✓ Coupon applied — ${label}!`;
    renderCart();
    toast('Coupon applied!', 'success', svgIcon('tag'));
  } else {
    State.appliedCoupon = null;
    msgEl.className     = 'coupon-msg error';
    msgEl.textContent   = 'Invalid or expired coupon code.';
    renderCart();
  }
}

/* ──────────────────────────────────────────────────────────
   CHECKOUT MODAL
──────────────────────────────────────────────────────────── */

function openCheckout() {
  if (State.cart.length === 0) {
    toast('Your cart is empty', 'error');
    return;
  }
  closeDrawer();
  renderCheckout();
  openModal('checkout-modal');
}

function renderCheckout() {
  // Items list
  const itemsEl = document.getElementById('checkout-items-list');
  itemsEl.innerHTML = State.cart.map(item => `
    <div class="invoice-item">
      <span class="invoice-item-name">${esc(item.product.name)}</span>
      <span class="invoice-item-qty">×${item.qty}</span>
      <span class="invoice-item-price">${fmt(item.product.price * item.qty)}</span>
    </div>`).join('');

  // Payment methods
  const methodsEl = document.getElementById('payment-options-list');
  const methods   = DB.paymentMethods().filter(m => m.active !== false);

  if (methods.length === 0) {
    methodsEl.innerHTML = `<p style="color:var(--muted);font-size:.875rem">No payment methods configured yet. Please contact the store admin.</p>`;
  } else {
    methodsEl.innerHTML = methods.map((m, i) => `
      <label class="payment-option" id="pm-label-${i}" onclick="selectPayment(${i})">
        <input type="radio" name="payment_method" value="${i}" ${i === 0 && !State.selectedPaymentMethod ? 'checked' : ''} />
        <div class="radio-dot"></div>
        <div class="payment-label">
          <div class="payment-name">${esc(m.name)}</div>
          <div class="payment-fee">${m.feePercent}% fee applies</div>
        </div>
      </label>`).join('');

    // Auto-select first if none selected
    if (!State.selectedPaymentMethod && methods.length > 0) {
      State.selectedPaymentMethod = methods[0];
      document.querySelector('.payment-option')?.classList.add('selected');
    }
  }

  updateCheckoutTotals();
}

function selectPayment(idx) {
  const methods = DB.paymentMethods().filter(m => m.active !== false);
  State.selectedPaymentMethod = methods[idx] || null;

  document.querySelectorAll('.payment-option').forEach((el, i) => {
    el.classList.toggle('selected', i === idx);
  });

  updateCheckoutTotals();
}

function updateCheckoutTotals() {
  const subtotal  = cartSubtotal();
  const discount  = couponDiscount(subtotal);
  const afterDisc = subtotal - discount;
  const fee       = paymentFee(afterDisc);
  const grand     = afterDisc + fee;

  document.getElementById('co-subtotal').textContent = fmt(subtotal);

  const discRow = document.getElementById('co-discount-row');
  if (discount > 0) {
    discRow.style.display = 'flex';
    document.getElementById('co-discount').textContent = `-${fmt(discount)}`;
  } else {
    discRow.style.display = 'none';
  }

  const feeRow = document.getElementById('co-fee-row');
  if (State.selectedPaymentMethod && fee > 0) {
    feeRow.style.display = 'flex';
    document.getElementById('co-fee-label').textContent = `${State.selectedPaymentMethod.name} Fee`;
    document.getElementById('co-fee').textContent = fmt(fee);
  } else {
    feeRow.style.display = 'none';
  }

  document.getElementById('co-grand-total').textContent = fmt(grand);

  // Enable confirm btn if payment selected
  document.getElementById('whatsapp-confirm-btn').disabled = !State.selectedPaymentMethod;
}

/* ──────────────────────────────────────────────────────────
   WHATSAPP CHECKOUT ENGINE
──────────────────────────────────────────────────────────── */

function confirmWhatsApp() {
  const name  = document.getElementById('customer-name').value.trim();
  const phone = document.getElementById('customer-phone').value.trim();

  if (!name) {
    toast('Please enter your name', 'error');
    document.getElementById('customer-name').focus();
    return;
  }
  if (!phone) {
    toast('Please enter your phone number', 'error');
    document.getElementById('customer-phone').focus();
    return;
  }
  if (!State.selectedPaymentMethod) {
    toast('Please select a payment method', 'error');
    return;
  }

  const settings  = DB.settings();
  const subtotal  = cartSubtotal();
  const discount  = couponDiscount(subtotal);
  const afterDisc = subtotal - discount;
  const fee       = paymentFee(afterDisc);
  const grand     = afterDisc + fee;
  const cur       = settings.currency || '$';

  // Build beautifully formatted message
  const divider   = '━━━━━━━━━━━━━━━━━━━━';
  const thinDiv   = '──────────────────────';

  const itemLines = State.cart.map(item => {
    const lineTotal = item.product.price * item.qty;
    return `• ${item.product.name}\n  ${item.qty} × ${cur}${item.product.price.toFixed(2)} = ${cur}${lineTotal.toFixed(2)}`;
  }).join('\n');

  let message = `🛒 *New Order — ${settings.storeName}*\n`;
  message += `${divider}\n\n`;

  message += `👤 *Customer Details*\n`;
  message += `${thinDiv}\n`;
  message += `Name:  ${name}\n`;
  message += `Phone: ${phone}\n\n`;

  message += `📦 *Order Items*\n`;
  message += `${thinDiv}\n`;
  message += `${itemLines}\n\n`;

  message += `💳 *Payment Summary*\n`;
  message += `${thinDiv}\n`;
  message += `Subtotal:             ${cur}${subtotal.toFixed(2)}\n`;

  if (discount > 0) {
    const couponLabel = State.appliedCoupon
      ? `Coupon (${State.appliedCoupon.code})`
      : 'Discount';
    message += `${couponLabel}: -${cur}${discount.toFixed(2)}\n`;
  }

  message += `Payment Method:       ${State.selectedPaymentMethod.name}\n`;

  if (fee > 0) {
    message += `Payment Fee (${State.selectedPaymentMethod.feePercent}%): ${cur}${fee.toFixed(2)}\n`;
  }

  message += `${thinDiv}\n`;
  message += `*GRAND TOTAL:          ${cur}${grand.toFixed(2)}*\n\n`;

  message += `${divider}\n`;
  message += `_Please confirm this order. Thank you! 🙏_`;

  const waNumber  = (settings.whatsappNumber || '').replace(/\D/g, '');
  const encodedMsg = encodeURIComponent(message);
  const waURL      = `https://wa.me/${waNumber}?text=${encodedMsg}`;

  window.open(waURL, '_blank');

  // Clear cart after sending
  setTimeout(() => {
    State.cart           = [];
    State.appliedCoupon  = null;
    State.selectedPaymentMethod = null;
    saveCart();
    renderCart();
    closeModal('checkout-modal');
    toast('Order sent via WhatsApp! 🎉', 'success', svgIcon('check'));
  }, 800);
}

/* ──────────────────────────────────────────────────────────
   HERO CAROUSEL
──────────────────────────────────────────────────────────── */

function renderHero() {
  const banners      = DB.banners();
  const slidesEl     = document.getElementById('hero-slides');
  const dotsEl       = document.getElementById('hero-dots');
  const heroSection  = document.getElementById('hero-section');

  if (!banners || banners.length === 0) {
    // Default hero
    const settings = DB.settings();
    heroSection.style.display = 'flex';
    slidesEl.innerHTML = `
      <div class="hero-slide active" style="background:linear-gradient(135deg,var(--ink) 0%,var(--sage-d) 100%);position:relative;inset:auto;flex:1;display:flex;align-items:center">
        <div class="container-main">
          <div class="hero-content">
            <span class="hero-eyebrow">Welcome</span>
            <h1 class="hero-title">${esc(settings.storeName || 'MyShop')}</h1>
            <p class="hero-sub">${esc(settings.storeTagline || 'Premium products delivered fast.')}</p>
            <button class="btn btn-amber btn-lg" onclick="document.getElementById('product-grid').scrollIntoView({behavior:'smooth'})">Shop Now</button>
          </div>
        </div>
      </div>`;
    dotsEl.innerHTML = '';
    return;
  }

  slidesEl.innerHTML = banners.map((b, i) => `
    <div class="hero-slide ${i === 0 ? 'active' : ''}"
         style="${b.image ? `background-image:url('${escAttr(b.image)}')` : `background:linear-gradient(135deg,var(--ink),var(--sage-d))`}">
      <div class="hero-overlay"></div>
      <div class="container-main">
        <div class="hero-content">
          ${b.eyebrow ? `<span class="hero-eyebrow">${esc(b.eyebrow)}</span>` : ''}
          <h1 class="hero-title">${esc(b.title || '')}</h1>
          ${b.subtitle ? `<p class="hero-sub">${esc(b.subtitle)}</p>` : ''}
          ${b.cta ? `<button class="btn btn-amber btn-lg" onclick="${b.ctaAction || ''}">${esc(b.cta)}</button>` : ''}
        </div>
      </div>
    </div>`).join('');

  dotsEl.innerHTML = banners.map((_, i) => `
    <button class="hero-dot ${i === 0 ? 'active' : ''}" onclick="goToSlide(${i})" aria-label="Slide ${i+1}"></button>`).join('');

  State.heroCurrentSlide = 0;
  startHeroAuto();
}

function goToSlide(idx) {
  const slides = document.querySelectorAll('.hero-slide');
  const dots   = document.querySelectorAll('.hero-dot');
  slides.forEach((s, i) => s.classList.toggle('active', i === idx));
  dots.forEach((d, i)   => d.classList.toggle('active', i === idx));
  State.heroCurrentSlide = idx;
}

function startHeroAuto() {
  if (State.heroInterval) clearInterval(State.heroInterval);
  const banners = DB.banners();
  if (banners.length <= 1) return;
  State.heroInterval = setInterval(() => {
    const next = (State.heroCurrentSlide + 1) % banners.length;
    goToSlide(next);
  }, 4500);
}

/* ──────────────────────────────────────────────────────────
   PROMO BANNERS
──────────────────────────────────────────────────────────── */

function renderPromos() {
  const promos  = DB.promos();
  const gridEl  = document.getElementById('promo-banners-grid');
  const section = document.getElementById('promo-banners-section');

  if (!promos || promos.length === 0) {
    section.style.display = 'none';
    return;
  }

  section.style.display = 'block';
  gridEl.style.gridTemplateColumns = promos.length === 1 ? '1fr' : 'repeat(auto-fit,minmax(280px,1fr))';

  gridEl.innerHTML = promos.map(p => `
    <div class="promo-banner">
      <div class="promo-banner-content">
        ${p.eyebrow ? `<div class="promo-banner-eyebrow">${esc(p.eyebrow)}</div>` : ''}
        <div class="promo-banner-title">${esc(p.title || '')}</div>
        ${p.subtitle ? `<p style="font-size:.875rem;color:rgba(255,255,255,.75);margin-bottom:16px">${esc(p.subtitle)}</p>` : ''}
        ${p.cta ? `<button class="btn btn-amber btn-sm">${esc(p.cta)}</button>` : ''}
      </div>
      ${p.image ? `<img class="promo-banner-img" src="${escAttr(p.image)}" alt="${escAttr(p.title || '')}" />` : ''}
    </div>`).join('');
}

/* ──────────────────────────────────────────────────────────
   ANNOUNCEMENT BAR
──────────────────────────────────────────────────────────── */

function renderAnnouncement() {
  const settings = DB.settings();
  const bar      = document.getElementById('announcement-bar');
  const txt      = document.getElementById('announcement-text');
  if (settings.announcementText) {
    txt.textContent     = settings.announcementText;
    bar.style.display   = 'block';
  } else {
    bar.style.display   = 'none';
  }
}

/* ──────────────────────────────────────────────────────────
   CATEGORIES
──────────────────────────────────────────────────────────── */

function renderCategories() {
  const cats   = DB.categories();
  const scroll = document.getElementById('category-scroll');

  const allChip = `
    <div class="cat-chip ${State.activeCategoryId === null ? 'active' : ''}" role="listitem" onclick="selectCategory(null)" tabindex="0">
      <div class="cat-chip-icon">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
      </div>
      <span class="cat-chip-label">All</span>
    </div>`;

  const catChips = cats.map(cat => `
    <div class="cat-chip ${State.activeCategoryId === cat.id ? 'active' : ''}" role="listitem" onclick="selectCategory('${escAttr(cat.id)}')" tabindex="0">
      <div class="cat-chip-icon">
        ${cat.image
          ? `<img src="${escAttr(cat.image)}" alt="${escAttr(cat.name)}" />`
          : `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>`}
      </div>
      <span class="cat-chip-label">${esc(cat.name)}</span>
    </div>`).join('');

  scroll.innerHTML = allChip + catChips;
}

function selectCategory(catId) {
  State.activeCategoryId    = catId;
  State.activeSubcategoryId = null;
  renderCategories();
  renderSubcategories();
  renderProducts();
}

/* ──────────────────────────────────────────────────────────
   SUBCATEGORIES
──────────────────────────────────────────────────────────── */

function renderSubcategories() {
  const section  = document.getElementById('subcategory-section');
  const scroll   = document.getElementById('subcat-scroll');

  if (!State.activeCategoryId) {
    section.style.display = 'none';
    return;
  }

  const subcats = DB.subcategories().filter(s => s.categoryId === State.activeCategoryId);

  if (subcats.length === 0) {
    section.style.display = 'none';
    return;
  }

  section.style.display = 'block';

  const allPill = `
    <div class="subcat-pill ${State.activeSubcategoryId === null ? 'active' : ''}" role="listitem" onclick="selectSubcategory(null)" tabindex="0">All</div>`;

  const pills = subcats.map(s => `
    <div class="subcat-pill ${State.activeSubcategoryId === s.id ? 'active' : ''}" role="listitem" onclick="selectSubcategory('${escAttr(s.id)}')" tabindex="0">${esc(s.name)}</div>`).join('');

  scroll.innerHTML = allPill + pills;
}

function selectSubcategory(subId) {
  State.activeSubcategoryId = subId;
  renderSubcategories();
  renderProducts();
}

/* ──────────────────────────────────────────────────────────
   PRODUCTS
──────────────────────────────────────────────────────────── */

function getFilteredProducts() {
  let products = DB.products();

  if (State.activeCategoryId) {
    products = products.filter(p => p.categoryId === State.activeCategoryId);
  }
  if (State.activeSubcategoryId) {
    products = products.filter(p => p.subcategoryId === State.activeSubcategoryId);
  }
  if (State.searchQuery) {
    const q = State.searchQuery.toLowerCase();
    products = products.filter(p =>
      p.name.toLowerCase().includes(q) ||
      (p.description || '').toLowerCase().includes(q)
    );
  }

  return products;
}

function renderProducts() {
  const grid    = document.getElementById('product-grid');
  const noMsg   = document.getElementById('no-products-msg');
  const titleEl = document.getElementById('products-section-title');
  const resetEl = document.getElementById('reset-filters-btn');

  const products = getFilteredProducts();

  // Title
  if (State.activeCategoryId) {
    const cat  = DB.categories().find(c => c.id === State.activeCategoryId);
    const sub  = State.activeSubcategoryId ? DB.subcategories().find(s => s.id === State.activeSubcategoryId) : null;
    titleEl.textContent = sub ? sub.name : (cat ? cat.name : 'Products');
  } else if (State.searchQuery) {
    titleEl.textContent = `Results for "${State.searchQuery}"`;
  } else {
    titleEl.textContent = 'All Products';
  }

  resetEl.style.display = (State.activeCategoryId || State.searchQuery) ? 'block' : 'none';

  if (products.length === 0) {
    grid.style.display  = 'none';
    noMsg.style.display = 'block';
    return;
  }

  noMsg.style.display = 'none';
  grid.style.display  = 'grid';

  grid.innerHTML = products.map(p => {
    const imgSrc = p.image || placeholderImg(p.name);
    return `
      <div class="product-card" onclick="openProductDetail('${escAttr(p.id)}')" role="button" tabindex="0" aria-label="${escAttr(p.name)}">
        <div class="product-img-wrap">
          <img src="${escAttr(imgSrc)}" alt="${escAttr(p.name)}" loading="lazy" onerror="this.src='${placeholderImg(p.name)}'" />
          ${p.badge ? `<span class="product-badge ${p.badge === 'New' ? 'new-badge' : ''}">${esc(p.badge)}</span>` : ''}
        </div>
        <div class="product-info">
          <div class="product-name">${esc(p.name)}</div>
          ${p.subLabel ? `<div class="product-sub">${esc(p.subLabel)}</div>` : ''}
          <div class="product-price-row">
            <span class="product-price">${fmt(p.price)}</span>
            <button class="product-add-btn" onclick="event.stopPropagation();addToCartDirect('${escAttr(p.id)}')" aria-label="Add ${escAttr(p.name)} to cart">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"/></svg>
            </button>
          </div>
        </div>
      </div>`;
  }).join('');
}

function addToCartDirect(productId) {
  const product = DB.products().find(p => p.id === productId);
  if (!product) return;
  cartAddProduct(product, 1);
  toast(`${product.name} added!`, 'success', svgIcon('bag'));
}

function resetFilters() {
  State.activeCategoryId    = null;
  State.activeSubcategoryId = null;
  State.searchQuery         = '';
  document.getElementById('mobile-search-input').value = '';
  renderCategories();
  renderSubcategories();
  renderProducts();
}

/* ──────────────────────────────────────────────────────────
   PRODUCT DETAIL MODAL
──────────────────────────────────────────────────────────── */

function openProductDetail(productId) {
  const product = DB.products().find(p => p.id === productId);
  if (!product) return;

  State.currentProductForModal = product;
  State.productDetailQty       = 1;

  const cats   = DB.categories();
  const subcats = DB.subcategories();
  const cat    = cats.find(c => c.id === product.categoryId);
  const sub    = subcats.find(s => s.id === product.subcategoryId);

  const imgSrc = product.image || placeholderImg(product.name);

  document.getElementById('pd-image').src         = imgSrc;
  document.getElementById('pd-image').alt         = product.name;
  document.getElementById('pd-title').textContent = product.name;
  document.getElementById('pd-price').textContent = fmt(product.price);
  document.getElementById('pd-description').textContent = product.description || 'No description available.';
  document.getElementById('pd-category').textContent    = [cat?.name, sub?.name].filter(Boolean).join(' › ');
  document.getElementById('pd-qty').textContent         = '1';

  openModal('product-modal');
}

function pdUpdateQty(delta) {
  State.productDetailQty = Math.max(1, State.productDetailQty + delta);
  document.getElementById('pd-qty').textContent = State.productDetailQty;
}

function pdAddToCart() {
  const product = State.currentProductForModal;
  if (!product) return;
  cartAddProduct(product, State.productDetailQty);
  closeModal('product-modal');
  toast(`${product.name} added!`, 'success', svgIcon('bag'));
  openDrawer();
}

/* ──────────────────────────────────────────────────────────
   STORE SETTINGS RENDERING
──────────────────────────────────────────────────────────── */

function renderStoreSettings() {
  const s = DB.settings();

  // Nav logo
  const logoEl = document.getElementById('store-nav-logo');
  if (logoEl) {
    const [first, ...rest] = (s.storeName || 'MyShop').split('');
    logoEl.innerHTML = `${esc(first)}<span>${esc(rest.join(''))}</span>`;
  }

  // Page title
  document.title = `${s.storeName || 'Store'} — Shop`;
  const titleEl = document.getElementById('store-page-title');
  if (titleEl) titleEl.textContent = `${s.storeName || 'Store'} — Shop`;

  // Footer
  const footerLogo = document.getElementById('footer-logo');
  if (footerLogo) {
    const [first, ...rest] = (s.storeName || 'MyShop').split('');
    footerLogo.innerHTML = `${esc(first)}<span>${esc(rest.join(''))}</span>`;
  }

  const footerDesc = document.getElementById('footer-description');
  if (footerDesc) footerDesc.textContent = s.footerDesc || '';

  const footerCopy = document.getElementById('footer-copyright');
  if (footerCopy) footerCopy.textContent = s.footerCopyright || '';

  const footerContact = document.getElementById('footer-contact-info');
  if (footerContact) footerContact.innerHTML = (s.footerContact || '').replace(/\n/g, '<br>');

  const footerWa = document.getElementById('footer-whatsapp-link');
  if (footerWa) {
    const num = (s.whatsappNumber || '').replace(/\D/g, '');
    footerWa.href = num ? `https://wa.me/${num}` : '#';
  }
}

/* ──────────────────────────────────────────────────────────
   SEARCH
──────────────────────────────────────────────────────────── */

function handleSearch(query) {
  State.searchQuery = query.trim();
  State.activeCategoryId    = null;
  State.activeSubcategoryId = null;
  renderCategories();
  renderSubcategories();
  renderProducts();
}

function debounce(fn, delay) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), delay);
  };
}

const debouncedSearch = debounce(handleSearch, 280);

/* ──────────────────────────────────────────────────────────
   UTILITIES
──────────────────────────────────────────────────────────── */

function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escAttr(str) {
  return String(str || '')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function placeholderImg(name) {
  const initials = (name || 'P').split(' ').map(w => w[0]).join('').slice(0,2).toUpperCase();
  const colors   = ['4A7C59','E8A838','64748B','0F0F0F','3a6347'];
  const color    = colors[name.length % colors.length];
  return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Crect width='400' height='400' fill='%23${color}'/%3E%3Ctext x='200' y='220' text-anchor='middle' font-family='sans-serif' font-size='120' font-weight='bold' fill='rgba(255,255,255,0.6)'%3E${initials}%3C/text%3E%3C/svg%3E`;
}

function svgIcon(name) {
  const icons = {
    trash: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>`,
    bag:   `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`,
    check: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>`,
    tag:   `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>`,
  };
  return icons[name] || '';
}

/* ──────────────────────────────────────────────────────────
   SEED DEFAULT DATA (if none exists)
──────────────────────────────────────────────────────────── */

function seedIfEmpty() {
  if (!localStorage.getItem('shop_settings')) {
    LS.set('shop_settings', defaultSettings());
  }

  if (!localStorage.getItem('shop_categories')) {
    const cats = [
      { id: 'cat-1', name: 'Electronics', image: '' },
      { id: 'cat-2', name: 'Clothing',    image: '' },
      { id: 'cat-3', name: 'Home & Garden', image: '' },
    ];
    LS.set('shop_categories', cats);

    const subs = [
      { id: 'sub-1', categoryId: 'cat-1', name: 'Phones'    },
      { id: 'sub-2', categoryId: 'cat-1', name: 'Laptops'   },
      { id: 'sub-3', categoryId: 'cat-2', name: 'Men'       },
      { id: 'sub-4', categoryId: 'cat-2', name: 'Women'     },
      { id: 'sub-5', categoryId: 'cat-3', name: 'Kitchen'   },
    ];
    LS.set('shop_subcategories', subs);

    const prods = [
      { id:'p1', name:'Wireless Earbuds Pro', categoryId:'cat-1', subcategoryId:'sub-1', price:49.99, description:'Premium wireless earbuds with 30hr battery life and active noise cancellation.', badge:'New', image:'' },
      { id:'p2', name:'Smart Watch Ultra',    categoryId:'cat-1', subcategoryId:'sub-1', price:129.99, description:'Track your health, notifications and more with this sleek smartwatch.', badge:'',    image:'' },
      { id:'p3', name:'Laptop Sleeve 15"',    categoryId:'cat-1', subcategoryId:'sub-2', price:24.99, description:'Slim protective sleeve for laptops up to 15 inches.', badge:'',    image:'' },
      { id:'p4', name:'Classic Oxford Shirt', categoryId:'cat-2', subcategoryId:'sub-3', price:39.99, description:'Crisp cotton oxford shirt, perfect for any occasion.', badge:'',    image:'' },
      { id:'p5', name:'Summer Floral Dress',  categoryId:'cat-2', subcategoryId:'sub-4', price:54.99, description:'Light, breezy floral dress for warm days.', badge:'Sale', image:'' },
      { id:'p6', name:'Chef\'s Knife Set',    categoryId:'cat-3', subcategoryId:'sub-5', price:89.99, description:'Professional 5-piece knife set with bamboo block.', badge:'',    image:'' },
      { id:'p7', name:'USB-C Hub 7-in-1',     categoryId:'cat-1', subcategoryId:'sub-2', price:34.99, description:'Expand your laptop with 7 ports including HDMI, USB, and SD card.', badge:'New', image:'' },
      { id:'p8', name:'Linen Chino Pants',    categoryId:'cat-2', subcategoryId:'sub-3', price:44.99, description:'Relaxed-fit linen chinos ideal for summer.', badge:'', image:'' },
    ];
    LS.set('shop_products', prods);
  }

  if (!localStorage.getItem('shop_payment_methods')) {
    LS.set('shop_payment_methods', [
      { id:'pm1', name:'Bank Transfer', feePercent: 0,   active: true },
      { id:'pm2', name:'PayPal',        feePercent: 3.5, active: true },
      { id:'pm3', name:'Credit Card',   feePercent: 2.5, active: true },
    ]);
  }

  if (!localStorage.getItem('shop_coupons')) {
    LS.set('shop_coupons', [
      { id:'c1', code:'SAVE10', type:'percent', value:10, active:true },
      { id:'c2', code:'FLAT5',  type:'fixed',   value:5,  active:true },
    ]);
  }

  if (!localStorage.getItem('shop_banners')) {
    LS.set('shop_banners', [
      { id:'b1', eyebrow:'Summer Sale', title:'Up to 40% Off Selected Items', subtitle:'Shop our seasonal deals before they\'re gone.', cta:'Shop Now', image:'' },
      { id:'b2', eyebrow:'New Arrivals', title:'Fresh Styles Just Landed', subtitle:'Discover the latest additions to our collection.', cta:'Explore', image:'' },
    ]);
  }

  if (!localStorage.getItem('shop_promos')) {
    LS.set('shop_promos', [
      { id:'pr1', eyebrow:'Free Shipping', title:'Order over $50 and get free delivery', subtitle:'Valid on all local orders this month.', cta:'View Products', image:'' },
      { id:'pr2', eyebrow:'Loyalty Rewards', title:'Earn points with every purchase', subtitle:'Join our rewards programme and save more.', cta:'Learn More', image:'' },
    ]);
  }
}

/* ──────────────────────────────────────────────────────────
   EVENT LISTENERS
──────────────────────────────────────────────────────────── */

function bindEvents() {
  // Cart
  document.getElementById('cart-open-btn').addEventListener('click', openDrawer);
  document.getElementById('cart-close-btn').addEventListener('click', closeDrawer);
  document.getElementById('drawer-overlay').addEventListener('click', closeDrawer);
  document.getElementById('checkout-btn').addEventListener('click', openCheckout);
  document.getElementById('coupon-apply-btn').addEventListener('click', applyCoupon);
  document.getElementById('coupon-input').addEventListener('keydown', e => { if (e.key === 'Enter') applyCoupon(); });

  // Checkout modal
  document.getElementById('checkout-close-btn').addEventListener('click', () => closeModal('checkout-modal'));
  document.getElementById('checkout-modal').addEventListener('click', e => { if (e.target === e.currentTarget) closeModal('checkout-modal'); });
  document.getElementById('whatsapp-confirm-btn').addEventListener('click', confirmWhatsApp);

  // Product detail modal
  document.getElementById('product-modal-close').addEventListener('click', () => closeModal('product-modal'));
  document.getElementById('product-modal').addEventListener('click', e => { if (e.target === e.currentTarget) closeModal('product-modal'); });
  document.getElementById('pd-qty-minus').addEventListener('click', () => pdUpdateQty(-1));
  document.getElementById('pd-qty-plus').addEventListener('click',  () => pdUpdateQty(1));
  document.getElementById('pd-add-to-cart').addEventListener('click', pdAddToCart);

  // Search
  const mSearch = document.getElementById('mobile-search-input');
  mSearch.addEventListener('input', e => debouncedSearch(e.target.value));

  const searchToggle = document.getElementById('search-toggle-btn');
  const mSearchBar   = document.getElementById('mobile-search-bar');
  searchToggle.addEventListener('click', () => {
    const visible = mSearchBar.style.display !== 'none';
    mSearchBar.style.display = visible ? 'none' : 'block';
    if (!visible) mSearch.focus();
  });

  // Reset filters
  document.getElementById('reset-filters-btn').addEventListener('click', resetFilters);

  // Keyboard nav for chips/pills
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeDrawer();
      closeModal('checkout-modal');
      closeModal('product-modal');
    }
  });
}

/* ──────────────────────────────────────────────────────────
   INIT
──────────────────────────────────────────────────────────── */

function init() {
  seedIfEmpty();
  loadCart();
  renderStoreSettings();
  renderAnnouncement();
  renderHero();
  renderPromos();
  renderCategories();
  renderSubcategories();
  renderProducts();
  renderCart();
  bindEvents();
}

document.addEventListener('DOMContentLoaded', init);

// Expose to global for inline onclick handlers
window.cartUpdateQty   = cartUpdateQty;
window.cartRemove      = cartRemove;
window.selectCategory  = selectCategory;
window.selectSubcategory = selectSubcategory;
window.addToCartDirect = addToCartDirect;
window.openProductDetail = openProductDetail;
window.selectPayment   = selectPayment;
window.goToSlide       = goToSlide;
window.resetFilters    = resetFilters;
