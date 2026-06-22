/* ============================================================
   admin.js — Admin Dashboard Core Logic
   Full CRUD: Categories, Subcategories, Products,
   Banners, Promos, Coupons, Payment Methods, Settings
   ============================================================ */

'use strict';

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
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {
      console.error('LS write error:', e);
    }
  },
  del: (key) => { try { localStorage.removeItem(key); } catch {} },
};

/* ──────────────────────────────────────────────────────────
   DATA ACCESSORS
──────────────────────────────────────────────────────────── */

const DB = {
  settings:       ()  => LS.get('shop_settings',        defaultSettings()),
  setSettings:    (v) => LS.set('shop_settings', v),

  categories:     ()  => LS.get('shop_categories',      []),
  setCategories:  (v) => LS.set('shop_categories', v),

  subcategories:  ()  => LS.get('shop_subcategories',   []),
  setSubcats:     (v) => LS.set('shop_subcategories', v),

  products:       ()  => LS.get('shop_products',        []),
  setProducts:    (v) => LS.set('shop_products', v),

  banners:        ()  => LS.get('shop_banners',         []),
  setBanners:     (v) => LS.set('shop_banners', v),

  promos:         ()  => LS.get('shop_promos',          []),
  setPromos:      (v) => LS.set('shop_promos', v),

  coupons:        ()  => LS.get('shop_coupons',         []),
  setCoupons:     (v) => LS.set('shop_coupons', v),

  paymentMethods: ()  => LS.get('shop_payment_methods', []),
  setPayments:    (v) => LS.set('shop_payment_methods', v),
};

function defaultSettings() {
  return {
    storeName:       'MyShop',
    storeLogo:       '',
    storeTagline:    'Premium products delivered fast.',
    announcementText:'',
    whatsappNumber:  '1234567890',
    currency:        '$',
    minFee:          2,
    footerDesc:      'Your favourite online destination for premium products delivered fast.',
    footerCopyright: '© 2025 MyShop. All rights reserved.',
    footerContact:   '',
  };
}

/* ──────────────────────────────────────────────────────────
   UNIQUE ID GENERATOR
──────────────────────────────────────────────────────────── */

function uid(prefix = 'id') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/* ──────────────────────────────────────────────────────────
   TOAST
──────────────────────────────────────────────────────────── */

function toast(msg, type = 'default') {
  const container = document.getElementById('toast-container');
  const el        = document.createElement('div');
  el.className    = `toast ${type}`;

  const icons = {
    success: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>`,
    error:   `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 6 6 18M6 6l12 12"/></svg>`,
    default: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
  };

  el.innerHTML = `${icons[type] || icons.default}<span>${esc(msg)}</span>`;
  container.appendChild(el);
  setTimeout(() => el.remove(), 2700);
}

/* ──────────────────────────────────────────────────────────
   ESCAPE HELPERS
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

/* ──────────────────────────────────────────────────────────
   NAVIGATION
──────────────────────────────────────────────────────────── */

const PAGE_TITLES = {
  dashboard:     'Dashboard',
  homepage:      'Homepage & Banners',
  promos:        'Promo Banners',
  categories:    'Categories',
  subcategories: 'Subcategories',
  products:      'Products',
  payments:      'Payment Methods',
  coupons:       'Coupons',
  settings:      'Store Settings',
};

function adminNav(pageId) {
  // Hide all pages
  document.querySelectorAll('.admin-page').forEach(p => p.classList.remove('active'));
  // Show target
  const target = document.getElementById(`page-${pageId}`);
  if (target) target.classList.add('active');

  // Update nav links
  document.querySelectorAll('.admin-nav-link').forEach(link => {
    link.classList.toggle('active', link.dataset.page === pageId);
  });

  // Update topbar title
  document.getElementById('admin-page-title').textContent = PAGE_TITLES[pageId] || 'Admin';

  // Refresh data for that page
  refreshPage(pageId);

  // Close mobile sidebar
  closeSidebar();
}

function refreshPage(pageId) {
  switch (pageId) {
    case 'dashboard':     renderDashboard();     break;
    case 'homepage':      renderHomepagePage();  break;
    case 'promos':        renderPromosPage();    break;
    case 'categories':    renderCategoriesPage();break;
    case 'subcategories': renderSubcatsPage();   break;
    case 'products':      renderProductsPage();  break;
    case 'payments':      renderPaymentsPage();  break;
    case 'coupons':       renderCouponsPage();   break;
    case 'settings':      renderSettingsPage();  break;
  }
}

/* ──────────────────────────────────────────────────────────
   SIDEBAR TOGGLE
──────────────────────────────────────────────────────────── */

function openSidebar() {
  document.getElementById('admin-sidebar').classList.add('open');
  document.getElementById('sidebar-overlay').classList.add('show');
}

function closeSidebar() {
  document.getElementById('admin-sidebar').classList.remove('open');
  document.getElementById('sidebar-overlay').classList.remove('show');
}

/* ──────────────────────────────────────────────────────────
   CONFIRM DIALOG
──────────────────────────────────────────────────────────── */

let _confirmCallback = null;

function confirmDelete(msg, callback) {
  document.getElementById('confirm-dialog-msg').textContent = msg;
  document.getElementById('confirm-dialog').classList.add('open');
  document.body.classList.add('no-scroll');
  _confirmCallback = callback;
}

function closeConfirm() {
  document.getElementById('confirm-dialog').classList.remove('open');
  document.body.classList.remove('no-scroll');
  _confirmCallback = null;
}

/* ──────────────────────────────────────────────────────────
   IMAGE UPLOAD → BASE64 HELPER
──────────────────────────────────────────────────────────── */

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload  = e => resolve(e.target.result);
    reader.onerror = ()  => reject(new Error('File read failed'));
    reader.readAsDataURL(file);
  });
}

// Temporary image storage during form editing
const TempImages = {
  bannerImg:  null,
  promoImg:   null,
  catImg:     null,
  prodImgs:   [],
};

/* ──────────────────────────────────────────────────────────
   ══════════════════════════════════════════════════════════
   PAGE: DASHBOARD
   ══════════════════════════════════════════════════════════
──────────────────────────────────────────────────────────── */

function renderDashboard() {
  const products  = DB.products();
  const cats      = DB.categories();
  const coupons   = DB.coupons().filter(c => c.active);
  const payments  = DB.paymentMethods();

  document.getElementById('stat-products').textContent   = products.length;
  document.getElementById('stat-categories').textContent = cats.length;
  document.getElementById('stat-coupons').textContent    = coupons.length;
  document.getElementById('stat-payments').textContent   = payments.length;

  // Recent products (last 5)
  const recent = [...products].reverse().slice(0, 5);
  const tbody  = document.getElementById('dashboard-recent-products');

  if (recent.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:32px">No products yet. <button class="btn btn-primary btn-sm" onclick="adminNav('products')" style="margin-left:8px">Add one</button></td></tr>`;
    return;
  }

  tbody.innerHTML = recent.map(p => {
    const cat = cats.find(c => c.id === p.categoryId);
    const img = p.image || placeholderImg(p.name);
    return `
      <tr>
        <td><img class="admin-table-img" src="${escAttr(img)}" alt="${escAttr(p.name)}" onerror="this.src='${placeholderImg(p.name)}'" /></td>
        <td style="font-weight:600">${esc(p.name)}</td>
        <td style="color:var(--sage);font-weight:600">${DB.settings().currency}${Number(p.price).toFixed(2)}</td>
        <td>${cat ? esc(cat.name) : '<span style="color:var(--muted)">—</span>'}</td>
        <td>
          <div class="admin-table-actions">
            <button class="btn btn-outline btn-sm" onclick="adminNav('products');editProduct('${escAttr(p.id)}')">Edit</button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

/* ──────────────────────────────────────────────────────────
   ══════════════════════════════════════════════════════════
   PAGE: HOMEPAGE & BANNERS
   ══════════════════════════════════════════════════════════
──────────────────────────────────────────────────────────── */

function renderHomepagePage() {
  const s = DB.settings();
  setValue('set-store-name',   s.storeName      || '');
  setValue('set-whatsapp',     s.whatsappNumber || '');
  setValue('set-tagline',      s.storeTagline   || '');
  setValue('set-currency',     s.currency       || '$');
  setValue('set-announcement', s.announcementText || '');
  renderBannersTable();
}

function saveStoreSettings() {
  const s = DB.settings();
  s.storeName       = getValue('set-store-name');
  s.whatsappNumber  = getValue('set-whatsapp').replace(/\D/g, '');
  s.storeTagline    = getValue('set-tagline');
  s.currency        = getValue('set-currency') || '$';
  s.announcementText = getValue('set-announcement');
  DB.setSettings(s);
  toast('Store settings saved!', 'success');
}

/* ── Banners ─────────────────────────────────────────────── */

function openBannerForm(editId = null) {
  TempImages.bannerImg = null;
  clearValue('banner-eyebrow');
  clearValue('banner-title');
  clearValue('banner-subtitle');
  clearValue('banner-cta');
  setValue('banner-edit-id', '');
  document.getElementById('banner-img-preview').innerHTML = '';

  if (editId) {
    const banner = DB.banners().find(b => b.id === editId);
    if (!banner) return;
    setValue('banner-edit-id',  editId);
    setValue('banner-eyebrow',  banner.eyebrow  || '');
    setValue('banner-title',    banner.title    || '');
    setValue('banner-subtitle', banner.subtitle || '');
    setValue('banner-cta',      banner.cta      || '');
    document.getElementById('banner-form-title').textContent = 'Edit Banner';
    if (banner.image) {
      TempImages.bannerImg = banner.image;
      document.getElementById('banner-img-preview').innerHTML =
        `<img src="${escAttr(banner.image)}" style="max-height:120px;border-radius:var(--radius-sm);margin-top:8px" />`;
    }
  } else {
    document.getElementById('banner-form-title').textContent = 'Add Banner';
  }

  document.getElementById('banner-form-wrap').style.display = 'block';
  document.getElementById('banner-form-wrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function closeBannerForm() {
  document.getElementById('banner-form-wrap').style.display = 'none';
  TempImages.bannerImg = null;
}

async function handleBannerImgUpload(input) {
  const file = input.files[0];
  if (!file) return;
  try {
    const b64 = await fileToBase64(file);
    TempImages.bannerImg = b64;
    document.getElementById('banner-img-preview').innerHTML =
      `<img src="${escAttr(b64)}" style="max-height:120px;border-radius:var(--radius-sm);margin-top:8px" />`;
  } catch { toast('Image upload failed', 'error'); }
}

function saveBanner() {
  const title = getValue('banner-title').trim();
  if (!title) { toast('Banner title is required', 'error'); return; }

  const banners  = DB.banners();
  const editId   = getValue('banner-edit-id');
  const bannerData = {
    eyebrow:  getValue('banner-eyebrow').trim(),
    title,
    subtitle: getValue('banner-subtitle').trim(),
    cta:      getValue('banner-cta').trim(),
    image:    TempImages.bannerImg || '',
  };

  if (editId) {
    const idx = banners.findIndex(b => b.id === editId);
    if (idx > -1) banners[idx] = { ...banners[idx], ...bannerData };
    toast('Banner updated!', 'success');
  } else {
    banners.push({ id: uid('banner'), ...bannerData });
    toast('Banner added!', 'success');
  }

  DB.setBanners(banners);
  closeBannerForm();
  renderBannersTable();
}

function deleteBanner(id) {
  confirmDelete('Delete this hero banner?', () => {
    DB.setBanners(DB.banners().filter(b => b.id !== id));
    renderBannersTable();
    toast('Banner deleted', 'default');
  });
}

function renderBannersTable() {
  const banners = DB.banners();
  const tbody   = document.getElementById('banners-table');

  if (!tbody) return;

  if (banners.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:28px">No banners yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = banners.map(b => {
    const img = b.image
      ? `<img class="admin-table-img" src="${escAttr(b.image)}" alt="${escAttr(b.title)}" />`
      : `<div class="admin-table-img" style="background:var(--ink);display:flex;align-items:center;justify-content:center;color:rgba(255,255,255,.4);font-size:.75rem">No img</div>`;
    return `
      <tr>
        <td>${img}</td>
        <td style="font-weight:600;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(b.title)}</td>
        <td>${esc(b.eyebrow || '—')}</td>
        <td>${esc(b.cta || '—')}</td>
        <td>
          <div class="admin-table-actions">
            <button class="btn btn-outline btn-sm" onclick="openBannerForm('${escAttr(b.id)}')">Edit</button>
            <button class="btn btn-danger btn-sm" onclick="deleteBanner('${escAttr(b.id)}')">Delete</button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

/* ──────────────────────────────────────────────────────────
   ══════════════════════════════════════════════════════════
   PAGE: PROMO BANNERS
   ══════════════════════════════════════════════════════════
──────────────────────────────────────────────────────────── */

function renderPromosPage() {
  renderPromosTable();
}

function openPromoForm(editId = null) {
  TempImages.promoImg = null;
  clearValue('promo-eyebrow');
  clearValue('promo-title');
  clearValue('promo-subtitle');
  clearValue('promo-cta');
  setValue('promo-edit-id', '');
  document.getElementById('promo-img-preview').innerHTML = '';

  if (editId) {
    const promo = DB.promos().find(p => p.id === editId);
    if (!promo) return;
    setValue('promo-edit-id',   editId);
    setValue('promo-eyebrow',   promo.eyebrow  || '');
    setValue('promo-title',     promo.title    || '');
    setValue('promo-subtitle',  promo.subtitle || '');
    setValue('promo-cta',       promo.cta      || '');
    document.getElementById('promo-form-title').textContent = 'Edit Promo Banner';
    if (promo.image) {
      TempImages.promoImg = promo.image;
      document.getElementById('promo-img-preview').innerHTML =
        `<img src="${escAttr(promo.image)}" style="max-height:100px;border-radius:var(--radius-sm);margin-top:8px" />`;
    }
  } else {
    document.getElementById('promo-form-title').textContent = 'Add Promo Banner';
  }

  document.getElementById('promo-form-wrap').style.display = 'block';
  document.getElementById('promo-form-wrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function closePromoForm() {
  document.getElementById('promo-form-wrap').style.display = 'none';
  TempImages.promoImg = null;
}

async function handlePromoImgUpload(input) {
  const file = input.files[0];
  if (!file) return;
  try {
    const b64 = await fileToBase64(file);
    TempImages.promoImg = b64;
    document.getElementById('promo-img-preview').innerHTML =
      `<img src="${escAttr(b64)}" style="max-height:100px;border-radius:var(--radius-sm);margin-top:8px" />`;
  } catch { toast('Image upload failed', 'error'); }
}

function savePromo() {
  const title = getValue('promo-title').trim();
  if (!title) { toast('Promo title is required', 'error'); return; }

  const promos  = DB.promos();
  const editId  = getValue('promo-edit-id');
  const data    = {
    eyebrow:  getValue('promo-eyebrow').trim(),
    title,
    subtitle: getValue('promo-subtitle').trim(),
    cta:      getValue('promo-cta').trim(),
    image:    TempImages.promoImg || '',
  };

  if (editId) {
    const idx = promos.findIndex(p => p.id === editId);
    if (idx > -1) promos[idx] = { ...promos[idx], ...data };
    toast('Promo updated!', 'success');
  } else {
    promos.push({ id: uid('promo'), ...data });
    toast('Promo added!', 'success');
  }

  DB.setPromos(promos);
  closePromoForm();
  renderPromosTable();
}

function deletePromo(id) {
  confirmDelete('Delete this promo banner?', () => {
    DB.setPromos(DB.promos().filter(p => p.id !== id));
    renderPromosTable();
    toast('Promo deleted', 'default');
  });
}

function renderPromosTable() {
  const promos = DB.promos();
  const tbody  = document.getElementById('promos-table');
  if (!tbody) return;

  if (promos.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:28px">No promo banners yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = promos.map(p => {
    const img = p.image
      ? `<img class="admin-table-img" src="${escAttr(p.image)}" alt="${escAttr(p.title)}" />`
      : `<div class="admin-table-img" style="background:var(--sage);display:flex;align-items:center;justify-content:center;color:rgba(255,255,255,.5);font-size:.72rem">No img</div>`;
    return `
      <tr>
        <td>${img}</td>
        <td style="font-weight:600">${esc(p.title)}</td>
        <td>${esc(p.eyebrow || '—')}</td>
        <td>${esc(p.cta || '—')}</td>
        <td>
          <div class="admin-table-actions">
            <button class="btn btn-outline btn-sm" onclick="openPromoForm('${escAttr(p.id)}')">Edit</button>
            <button class="btn btn-danger btn-sm" onclick="deletePromo('${escAttr(p.id)}')">Delete</button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

/* ──────────────────────────────────────────────────────────
   ══════════════════════════════════════════════════════════
   PAGE: CATEGORIES
   ══════════════════════════════════════════════════════════
──────────────────────────────────────────────────────────── */

function renderCategoriesPage() {
  renderCategoriesTable();
}

function openCatForm(editId = null) {
  TempImages.catImg = null;
  clearValue('cat-name');
  setValue('cat-edit-id', '');
  document.getElementById('cat-img-preview').innerHTML = '';

  if (editId) {
    const cat = DB.categories().find(c => c.id === editId);
    if (!cat) return;
    setValue('cat-edit-id', editId);
    setValue('cat-name',    cat.name);
    document.getElementById('cat-form-title').textContent = 'Edit Category';
    if (cat.image) {
      TempImages.catImg = cat.image;
      document.getElementById('cat-img-preview').innerHTML =
        `<img src="${escAttr(cat.image)}" style="max-height:80px;border-radius:50%;margin-top:8px" />`;
    }
  } else {
    document.getElementById('cat-form-title').textContent = 'Add Category';
  }

  document.getElementById('cat-form-wrap').style.display = 'block';
  document.getElementById('cat-form-wrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function closeCatForm() {
  document.getElementById('cat-form-wrap').style.display = 'none';
  TempImages.catImg = null;
}

async function handleCatImgUpload(input) {
  const file = input.files[0];
  if (!file) return;
  try {
    const b64 = await fileToBase64(file);
    TempImages.catImg = b64;
    document.getElementById('cat-img-preview').innerHTML =
      `<img src="${escAttr(b64)}" style="max-height:80px;border-radius:50%;margin-top:8px" />`;
  } catch { toast('Image upload failed', 'error'); }
}

function saveCategory() {
  const name = getValue('cat-name').trim();
  if (!name) { toast('Category name is required', 'error'); return; }

  const cats   = DB.categories();
  const editId = getValue('cat-edit-id');
  const data   = { name, image: TempImages.catImg || '' };

  if (editId) {
    const idx = cats.findIndex(c => c.id === editId);
    if (idx > -1) cats[idx] = { ...cats[idx], ...data };
    toast('Category updated!', 'success');
  } else {
    cats.push({ id: uid('cat'), ...data });
    toast('Category added!', 'success');
  }

  DB.setCategories(cats);
  closeCatForm();
  renderCategoriesTable();
}

function deleteCategory(id) {
  confirmDelete('Delete this category? Subcategories and products linked to it will become uncategorised.', () => {
    DB.setCategories(DB.categories().filter(c => c.id !== id));
    // Unlink subcategories
    const subs = DB.subcategories().map(s => s.categoryId === id ? { ...s, categoryId: '' } : s);
    DB.setSubcats(subs);
    // Unlink products
    const prods = DB.products().map(p => p.categoryId === id ? { ...p, categoryId: '', subcategoryId: '' } : p);
    DB.setProducts(prods);
    renderCategoriesTable();
    toast('Category deleted', 'default');
  });
}

function renderCategoriesTable() {
  const cats  = DB.categories();
  const subs  = DB.subcategories();
  const prods = DB.products();
  const tbody = document.getElementById('categories-table');
  if (!tbody) return;

  if (cats.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:28px">No categories yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = cats.map(c => {
    const subCount  = subs.filter(s => s.categoryId === c.id).length;
    const prodCount = prods.filter(p => p.categoryId === c.id).length;
    const img = c.image
      ? `<img class="admin-table-img" src="${escAttr(c.image)}" alt="${escAttr(c.name)}" style="border-radius:50%" />`
      : `<div class="admin-table-img" style="border-radius:50%;background:var(--blush);display:flex;align-items:center;justify-content:center;color:var(--muted);font-weight:700">${esc(c.name[0])}</div>`;
    return `
      <tr>
        <td>${img}</td>
        <td style="font-weight:600">${esc(c.name)}</td>
        <td><span class="badge badge-blue">${subCount} sub${subCount !== 1 ? 's' : ''}</span></td>
        <td><span class="badge badge-green">${prodCount} product${prodCount !== 1 ? 's' : ''}</span></td>
        <td>
          <div class="admin-table-actions">
            <button class="btn btn-outline btn-sm" onclick="openCatForm('${escAttr(c.id)}')">Edit</button>
            <button class="btn btn-danger btn-sm" onclick="deleteCategory('${escAttr(c.id)}')">Delete</button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

/* ──────────────────────────────────────────────────────────
   ══════════════════════════════════════════════════════════
   PAGE: SUBCATEGORIES
   ══════════════════════════════════════════════════════════
──────────────────────────────────────────────────────────── */

function renderSubcatsPage() {
  populateCatSelect('subcat-category');
  renderSubcatsTable();
}

function openSubcatForm(editId = null) {
  clearValue('subcat-name');
  setValue('subcat-edit-id', '');
  populateCatSelect('subcat-category');

  if (editId) {
    const sub = DB.subcategories().find(s => s.id === editId);
    if (!sub) return;
    setValue('subcat-edit-id',   editId);
    setValue('subcat-name',      sub.name);
    setValue('subcat-category',  sub.categoryId);
    document.getElementById('subcat-form-title').textContent = 'Edit Subcategory';
  } else {
    document.getElementById('subcat-form-title').textContent = 'Add Subcategory';
  }

  document.getElementById('subcat-form-wrap').style.display = 'block';
  document.getElementById('subcat-form-wrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function closeSubcatForm() {
  document.getElementById('subcat-form-wrap').style.display = 'none';
}

function saveSubcategory() {
  const name      = getValue('subcat-name').trim();
  const categoryId = getValue('subcat-category');
  if (!name) { toast('Subcategory name is required', 'error'); return; }

  const subs   = DB.subcategories();
  const editId = getValue('subcat-edit-id');
  const data   = { name, categoryId };

  if (editId) {
    const idx = subs.findIndex(s => s.id === editId);
    if (idx > -1) subs[idx] = { ...subs[idx], ...data };
    toast('Subcategory updated!', 'success');
  } else {
    subs.push({ id: uid('sub'), ...data });
    toast('Subcategory added!', 'success');
  }

  DB.setSubcats(subs);
  closeSubcatForm();
  renderSubcatsTable();
}

function deleteSubcategory(id) {
  confirmDelete('Delete this subcategory? Products linked to it will be uncategorised from this sub.', () => {
    DB.setSubcats(DB.subcategories().filter(s => s.id !== id));
    const prods = DB.products().map(p => p.subcategoryId === id ? { ...p, subcategoryId: '' } : p);
    DB.setProducts(prods);
    renderSubcatsTable();
    toast('Subcategory deleted', 'default');
  });
}

function renderSubcatsTable() {
  const subs  = DB.subcategories();
  const cats  = DB.categories();
  const prods = DB.products();
  const tbody = document.getElementById('subcategories-table');
  if (!tbody) return;

  if (subs.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:var(--muted);padding:28px">No subcategories yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = subs.map(s => {
    const cat       = cats.find(c => c.id === s.categoryId);
    const prodCount = prods.filter(p => p.subcategoryId === s.id).length;
    return `
      <tr>
        <td style="font-weight:600">${esc(s.name)}</td>
        <td>${cat ? `<span class="badge badge-amber">${esc(cat.name)}</span>` : '<span style="color:var(--muted)">—</span>'}</td>
        <td><span class="badge badge-green">${prodCount} product${prodCount !== 1 ? 's' : ''}</span></td>
        <td>
          <div class="admin-table-actions">
            <button class="btn btn-outline btn-sm" onclick="openSubcatForm('${escAttr(s.id)}')">Edit</button>
            <button class="btn btn-danger btn-sm" onclick="deleteSubcategory('${escAttr(s.id)}')">Delete</button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

function populateCatSelect(selectId) {
  const sel  = document.getElementById(selectId);
  if (!sel) return;
  const cats = DB.categories();
  const currentVal = sel.value;
  sel.innerHTML = `<option value="">— Select category —</option>` +
    cats.map(c => `<option value="${escAttr(c.id)}" ${currentVal === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
}

/* ──────────────────────────────────────────────────────────
   ══════════════════════════════════════════════════════════
   PAGE: PRODUCTS
   ══════════════════════════════════════════════════════════
──────────────────────────────────────────────────────────── */

function renderProductsPage() {
  populateCatSelect('prod-category');
  updateProdSubcatOptions();
  renderProductsTable();
}

function openProductForm(editId = null) {
  TempImages.prodImgs = [];
  clearValue('prod-name');
  clearValue('prod-price');
  clearValue('prod-description');
  clearValue('prod-sublabel');
  setValue('prod-badge', '');
  setValue('prod-edit-id', '');
  document.getElementById('prod-img-preview').innerHTML = '';
  populateCatSelect('prod-category');
  updateProdSubcatOptions();

  if (editId) {
    editProduct(editId);
    return;
  }

  document.getElementById('product-form-title').textContent = 'Add Product';
  document.getElementById('product-form-wrap').style.display = 'block';
  document.getElementById('product-form-wrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function editProduct(id) {
  const product = DB.products().find(p => p.id === id);
  if (!product) return;

  TempImages.prodImgs = product.image ? [product.image] : [];

  setValue('prod-edit-id',    id);
  setValue('prod-name',       product.name);
  setValue('prod-price',      product.price);
  setValue('prod-description',product.description || '');
  setValue('prod-sublabel',   product.subLabel    || '');
  setValue('prod-badge',      product.badge       || '');

  populateCatSelect('prod-category');
  setValue('prod-category', product.categoryId || '');
  updateProdSubcatOptions();
  setValue('prod-subcategory', product.subcategoryId || '');

  document.getElementById('product-form-title').textContent = 'Edit Product';

  // Preview existing image
  const previewGrid = document.getElementById('prod-img-preview');
  previewGrid.innerHTML = TempImages.prodImgs.map((img, idx) => `
    <div class="img-preview-item">
      <img src="${escAttr(img)}" alt="Product image" />
      <button class="img-preview-remove" onclick="removeProdImg(${idx})">✕</button>
    </div>`).join('');

  document.getElementById('product-form-wrap').style.display = 'block';
  document.getElementById('product-form-wrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function closeProductForm() {
  document.getElementById('product-form-wrap').style.display = 'none';
  TempImages.prodImgs = [];
}

function updateProdSubcatOptions() {
  const catId  = getValue('prod-category');
  const sel    = document.getElementById('prod-subcategory');
  const subs   = DB.subcategories().filter(s => s.categoryId === catId);
  const curVal = sel ? sel.value : '';

  if (sel) {
    sel.innerHTML = `<option value="">— None —</option>` +
      subs.map(s => `<option value="${escAttr(s.id)}" ${curVal === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
  }
}

async function handleProdImgUpload(input) {
  const files = Array.from(input.files);
  for (const file of files) {
    try {
      const b64 = await fileToBase64(file);
      TempImages.prodImgs.push(b64);
    } catch { toast('One image failed to upload', 'error'); }
  }
  renderProdImgPreview();
}

function removeProdImg(idx) {
  TempImages.prodImgs.splice(idx, 1);
  renderProdImgPreview();
}

function renderProdImgPreview() {
  const grid = document.getElementById('prod-img-preview');
  if (!grid) return;
  grid.innerHTML = TempImages.prodImgs.map((img, idx) => `
    <div class="img-preview-item">
      <img src="${escAttr(img)}" alt="Product image ${idx + 1}" />
      <button class="img-preview-remove" onclick="removeProdImg(${idx})">✕</button>
    </div>`).join('');
}

function saveProduct() {
  const name  = getValue('prod-name').trim();
  const price = parseFloat(getValue('prod-price'));

  if (!name)         { toast('Product name is required', 'error'); return; }
  if (isNaN(price) || price < 0) { toast('Valid price is required', 'error'); return; }

  const products = DB.products();
  const editId   = getValue('prod-edit-id');

  const data = {
    name,
    price,
    categoryId:    getValue('prod-category'),
    subcategoryId: getValue('prod-subcategory'),
    description:   getValue('prod-description').trim(),
    subLabel:      getValue('prod-sublabel').trim(),
    badge:         getValue('prod-badge'),
    image:         TempImages.prodImgs[0] || '',
    images:        TempImages.prodImgs,
  };

  if (editId) {
    const idx = products.findIndex(p => p.id === editId);
    if (idx > -1) products[idx] = { ...products[idx], ...data };
    toast('Product updated!', 'success');
  } else {
    products.push({ id: uid('prod'), ...data });
    toast('Product added!', 'success');
  }

  DB.setProducts(products);
  closeProductForm();
  renderProductsTable();
  renderDashboardStats();
}

function deleteProduct(id) {
  const product = DB.products().find(p => p.id === id);
  confirmDelete(`Delete "${product?.name || 'this product'}"?`, () => {
    DB.setProducts(DB.products().filter(p => p.id !== id));
    renderProductsTable();
    renderDashboardStats();
    toast('Product deleted', 'default');
  });
}

function renderProductsTable() {
  const products = DB.products();
  const cats     = DB.categories();
  const subs     = DB.subcategories();
  const cur      = DB.settings().currency || '$';
  const tbody    = document.getElementById('products-table');
  if (!tbody) return;

  if (products.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:28px">No products yet. Click "+ Add Product" to get started.</td></tr>`;
    return;
  }

  tbody.innerHTML = products.map(p => {
    const cat = cats.find(c => c.id === p.categoryId);
    const sub = subs.find(s => s.id === p.subcategoryId);
    const img = p.image || placeholderImg(p.name);
    const badgeColors = { New:'badge-green', Sale:'badge-red', Hot:'badge-red', Limited:'badge-amber' };
    const badgeHtml = p.badge
      ? `<span class="badge ${badgeColors[p.badge] || 'badge-blue'}">${esc(p.badge)}</span>`
      : '—';
    const catLabel = [cat?.name, sub?.name].filter(Boolean).join(' › ') || '—';
    return `
      <tr>
        <td><img class="admin-table-img" src="${escAttr(img)}" alt="${escAttr(p.name)}" onerror="this.src='${placeholderImg(p.name)}'" /></td>
        <td style="font-weight:600;max-width:200px"><div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.name)}</div></td>
        <td style="color:var(--sage);font-weight:600">${cur}${Number(p.price).toFixed(2)}</td>
        <td style="color:var(--slate);font-size:.8125rem">${esc(catLabel)}</td>
        <td>${badgeHtml}</td>
        <td>
          <div class="admin-table-actions">
            <button class="btn btn-outline btn-sm" onclick="openProductForm('${escAttr(p.id)}')">Edit</button>
            <button class="btn btn-danger btn-sm" onclick="deleteProduct('${escAttr(p.id)}')">Delete</button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

/* ──────────────────────────────────────────────────────────
   ══════════════════════════════════════════════════════════
   PAGE: PAYMENT METHODS
   ══════════════════════════════════════════════════════════
──────────────────────────────────────────────────────────── */

function renderPaymentsPage() {
  const settings = DB.settings();
  setValue('min-fee-input', settings.minFee || 2);
  renderPaymentMethodsTable();
}

function saveMinFee() {
  const val = parseFloat(getValue('min-fee-input'));
  if (isNaN(val) || val < 0) { toast('Enter a valid minimum fee', 'error'); return; }
  const s   = DB.settings();
  s.minFee  = val;
  DB.setSettings(s);
  toast(`Minimum fee set to ${s.currency}${val.toFixed(2)}`, 'success');
}

function savePaymentMethod() {
  const name    = getValue('pm-name').trim();
  const feeVal  = getValue('pm-fee').trim();
  const fee     = parseFloat(feeVal);

  if (!name)            { toast('Method name is required', 'error'); return; }
  if (isNaN(fee) || fee < 0 || fee > 100) { toast('Fee must be between 0 and 100', 'error'); return; }

  const methods = DB.paymentMethods();
  const editId  = getValue('pm-edit-id');
  const data    = { name, feePercent: fee, active: true };

  if (editId) {
    const idx = methods.findIndex(m => m.id === editId);
    if (idx > -1) methods[idx] = { ...methods[idx], ...data };
    toast('Payment method updated!', 'success');
  } else {
    methods.push({ id: uid('pm'), ...data });
    toast('Payment method added!', 'success');
  }

  DB.setPayments(methods);
  resetPmForm();
  renderPaymentMethodsTable();
}

function editPaymentMethod(id) {
  const method = DB.paymentMethods().find(m => m.id === id);
  if (!method) return;
  setValue('pm-edit-id', id);
  setValue('pm-name',    method.name);
  setValue('pm-fee',     method.feePercent);
  document.getElementById('pm-form-title').textContent = 'Edit Payment Method';
  document.getElementById('pm-name').focus();
}

function deletePaymentMethod(id) {
  confirmDelete('Delete this payment method?', () => {
    DB.setPayments(DB.paymentMethods().filter(m => m.id !== id));
    renderPaymentMethodsTable();
    toast('Payment method deleted', 'default');
  });
}

function togglePaymentActive(id) {
  const methods = DB.paymentMethods();
  const method  = methods.find(m => m.id === id);
  if (!method) return;
  method.active = !method.active;
  DB.setPayments(methods);
  renderPaymentMethodsTable();
  toast(`${method.name} ${method.active ? 'enabled' : 'disabled'}`, 'default');
}

function resetPmForm() {
  setValue('pm-edit-id', '');
  clearValue('pm-name');
  clearValue('pm-fee');
  document.getElementById('pm-form-title').textContent = 'Add Payment Method';
}

function renderPaymentMethodsTable() {
  const methods  = DB.paymentMethods();
  const currency = DB.settings().currency || '$';
  const tbody    = document.getElementById('payment-methods-table');
  if (!tbody) return;

  if (methods.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:var(--muted);padding:28px">No payment methods configured.</td></tr>`;
    return;
  }

  tbody.innerHTML = methods.map(m => `
    <tr>
      <td style="font-weight:600">${esc(m.name)}</td>
      <td>
        <span class="badge ${m.feePercent === 0 ? 'badge-green' : 'badge-amber'}">
          ${m.feePercent === 0 ? 'No Fee' : `${m.feePercent}%`}
        </span>
      </td>
      <td>
        <button onclick="togglePaymentActive('${escAttr(m.id)}')"
          class="badge ${m.active ? 'badge-green' : 'badge-red'}"
          style="border:none;cursor:pointer;padding:4px 12px">
          ${m.active ? 'Active' : 'Inactive'}
        </button>
      </td>
      <td>
        <div class="admin-table-actions">
          <button class="btn btn-outline btn-sm" onclick="editPaymentMethod('${escAttr(m.id)}')">Edit</button>
          <button class="btn btn-danger btn-sm" onclick="deletePaymentMethod('${escAttr(m.id)}')">Delete</button>
        </div>
      </td>
    </tr>`).join('');
}

/* ──────────────────────────────────────────────────────────
   ══════════════════════════════════════════════════════════
   PAGE: COUPONS
   ══════════════════════════════════════════════════════════
──────────────────────────────────────────────────────────── */

function renderCouponsPage() {
  renderCouponsTable();
}

function saveCoupon() {
  const code  = getValue('coupon-code').trim().toUpperCase();
  const type  = getValue('coupon-type');
  const value = parseFloat(getValue('coupon-value'));

  if (!code)               { toast('Coupon code is required', 'error'); return; }
  if (isNaN(value) || value <= 0) { toast('Discount value must be greater than 0', 'error'); return; }
  if (type === 'percent' && value > 100) { toast('Percentage cannot exceed 100', 'error'); return; }

  const coupons = DB.coupons();
  const editId  = getValue('coupon-edit-id');

  // Duplicate check (skip self)
  const duplicate = coupons.find(c => c.code === code && c.id !== editId);
  if (duplicate) { toast(`Coupon code "${code}" already exists`, 'error'); return; }

  const data = { code, type, value, active: true };

  if (editId) {
    const idx = coupons.findIndex(c => c.id === editId);
    if (idx > -1) coupons[idx] = { ...coupons[idx], ...data };
    toast('Coupon updated!', 'success');
  } else {
    coupons.push({ id: uid('coupon'), ...data });
    toast('Coupon added!', 'success');
  }

  DB.setCoupons(coupons);
  resetCouponForm();
  renderCouponsTable();
}

function editCoupon(id) {
  const coupon = DB.coupons().find(c => c.id === id);
  if (!coupon) return;
  setValue('coupon-edit-id', id);
  setValue('coupon-code',    coupon.code);
  setValue('coupon-type',    coupon.type);
  setValue('coupon-value',   coupon.value);
  document.getElementById('coupon-form-title').textContent = 'Edit Coupon';
  document.getElementById('coupon-code').focus();
}

function deleteCoupon(id) {
  const coupon = DB.coupons().find(c => c.id === id);
  confirmDelete(`Delete coupon "${coupon?.code || id}"?`, () => {
    DB.setCoupons(DB.coupons().filter(c => c.id !== id));
    renderCouponsTable();
    toast('Coupon deleted', 'default');
  });
}

function toggleCouponActive(id) {
  const coupons = DB.coupons();
  const coupon  = coupons.find(c => c.id === id);
  if (!coupon) return;
  coupon.active = !coupon.active;
  DB.setCoupons(coupons);
  renderCouponsTable();
  toast(`Coupon ${coupon.active ? 'activated' : 'deactivated'}`, 'default');
}

function resetCouponForm() {
  setValue('coupon-edit-id', '');
  clearValue('coupon-code');
  setValue('coupon-type', 'percent');
  clearValue('coupon-value');
  document.getElementById('coupon-form-title').textContent = 'Add Coupon';
}

function renderCouponsTable() {
  const coupons  = DB.coupons();
  const currency = DB.settings().currency || '$';
  const tbody    = document.getElementById('coupons-table');
  if (!tbody) return;

  if (coupons.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:28px">No coupons yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = coupons.map(c => {
    const valueDisplay = c.type === 'percent' ? `${c.value}%` : `${currency}${Number(c.value).toFixed(2)}`;
    return `
      <tr>
        <td>
          <code style="background:var(--blush);padding:4px 10px;border-radius:var(--radius-sm);font-size:.875rem;font-weight:700;letter-spacing:.05em">${esc(c.code)}</code>
        </td>
        <td><span class="badge ${c.type === 'percent' ? 'badge-blue' : 'badge-amber'}">${c.type === 'percent' ? 'Percentage' : 'Fixed'}</span></td>
        <td style="font-weight:600;color:var(--sage)">${esc(valueDisplay)}</td>
        <td>
          <button onclick="toggleCouponActive('${escAttr(c.id)}')"
            class="badge ${c.active ? 'badge-green' : 'badge-red'}"
            style="border:none;cursor:pointer;padding:4px 12px">
            ${c.active ? 'Active' : 'Inactive'}
          </button>
        </td>
        <td>
          <div class="admin-table-actions">
            <button class="btn btn-outline btn-sm" onclick="editCoupon('${escAttr(c.id)}')">Edit</button>
            <button class="btn btn-danger btn-sm" onclick="deleteCoupon('${escAttr(c.id)}')">Delete</button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

/* ──────────────────────────────────────────────────────────
   ══════════════════════════════════════════════════════════
   PAGE: STORE SETTINGS
   ══════════════════════════════════════════════════════════
──────────────────────────────────────────────────────────── */

function renderSettingsPage() {
  const s = DB.settings();
  setValue('ss-store-name',    s.storeName       || '');
  setValue('ss-currency',      s.currency        || '$');
  setValue('ss-tagline',       s.storeTagline    || '');
  setValue('ss-whatsapp',      s.whatsappNumber  || '');
  setValue('ss-announcement',  s.announcementText|| '');
  setValue('ss-footer-desc',   s.footerDesc      || '');
  setValue('ss-footer-contact',s.footerContact   || '');
  setValue('ss-footer-copy',   s.footerCopyright || '');
}

function saveAllSettings() {
  const s           = DB.settings();
  s.storeName       = getValue('ss-store-name').trim()    || s.storeName;
  s.currency        = getValue('ss-currency').trim()      || '$';
  s.storeTagline    = getValue('ss-tagline').trim();
  s.whatsappNumber  = getValue('ss-whatsapp').replace(/\D/g,'');
  s.announcementText= getValue('ss-announcement').trim();
  s.footerDesc      = getValue('ss-footer-desc').trim();
  s.footerContact   = getValue('ss-footer-contact').trim();
  s.footerCopyright = getValue('ss-footer-copy').trim();
  DB.setSettings(s);
  toast('All settings saved!', 'success');
}

/* ──────────────────────────────────────────────────────────
   DANGER ZONE
──────────────────────────────────────────────────────────── */

function clearAllData() {
  confirmDelete(
    'This will delete ALL store data (products, categories, banners, coupons, settings). This cannot be undone!',
    () => {
      [
        'shop_settings','shop_categories','shop_subcategories','shop_products',
        'shop_banners','shop_promos','shop_coupons','shop_payment_methods','shop_cart',
      ].forEach(k => LS.del(k));
      toast('All data cleared. Reload to reinitialize.', 'default');
      setTimeout(() => location.reload(), 1500);
    }
  );
}

function clearCart() {
  LS.del('shop_cart');
  toast('Customer cart cleared', 'success');
}

/* ──────────────────────────────────────────────────────────
   DASHBOARD STATS HELPER
──────────────────────────────────────────────────────────── */

function renderDashboardStats() {
  const statProds = document.getElementById('stat-products');
  const statCats  = document.getElementById('stat-categories');
  const statCoup  = document.getElementById('stat-coupons');
  const statPay   = document.getElementById('stat-payments');
  if (statProds) statProds.textContent = DB.products().length;
  if (statCats)  statCats.textContent  = DB.categories().length;
  if (statCoup)  statCoup.textContent  = DB.coupons().filter(c => c.active).length;
  if (statPay)   statPay.textContent   = DB.paymentMethods().length;
}

/* ──────────────────────────────────────────────────────────
   UTILITY: FORM FIELD HELPERS
──────────────────────────────────────────────────────────── */

function getValue(id) {
  const el = document.getElementById(id);
  return el ? el.value : '';
}

function setValue(id, val) {
  const el = document.getElementById(id);
  if (el) el.value = val !== undefined && val !== null ? val : '';
}

function clearValue(id) {
  setValue(id, '');
}

/* ──────────────────────────────────────────────────────────
   PLACEHOLDER IMAGE (SVG data URI)
──────────────────────────────────────────────────────────── */

function placeholderImg(name) {
  const initials = (name || 'P').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const colors   = ['4A7C59', 'E8A838', '64748B', '0F0F0F', '3a6347'];
  const color    = colors[(name || '').length % colors.length];
  return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Crect width='400' height='400' fill='%23${color}'/%3E%3Ctext x='200' y='220' text-anchor='middle' font-family='sans-serif' font-size='120' font-weight='bold' fill='rgba(255,255,255,0.6)'%3E${initials}%3C/text%3E%3C/svg%3E`;
}

/* ──────────────────────────────────────────────────────────
   SEED DATA (if empty — mirrors app.js seed)
──────────────────────────────────────────────────────────── */

function seedIfEmpty() {
  if (localStorage.getItem('shop_settings')) return; // already seeded

  LS.set('shop_settings', defaultSettings());

  LS.set('shop_categories', [
    { id: 'cat-1', name: 'Electronics',   image: '' },
    { id: 'cat-2', name: 'Clothing',      image: '' },
    { id: 'cat-3', name: 'Home & Garden', image: '' },
  ]);

  LS.set('shop_subcategories', [
    { id: 'sub-1', categoryId: 'cat-1', name: 'Phones'  },
    { id: 'sub-2', categoryId: 'cat-1', name: 'Laptops' },
    { id: 'sub-3', categoryId: 'cat-2', name: 'Men'     },
    { id: 'sub-4', categoryId: 'cat-2', name: 'Women'   },
    { id: 'sub-5', categoryId: 'cat-3', name: 'Kitchen' },
  ]);

  LS.set('shop_products', [
    { id:'p1', name:'Wireless Earbuds Pro',  categoryId:'cat-1', subcategoryId:'sub-1', price:49.99,  description:'Premium wireless earbuds with 30hr battery and ANC.',         badge:'New',  image:'' },
    { id:'p2', name:'Smart Watch Ultra',     categoryId:'cat-1', subcategoryId:'sub-1', price:129.99, description:'Track health and notifications with this sleek smartwatch.',   badge:'',     image:'' },
    { id:'p3', name:'Laptop Sleeve 15"',     categoryId:'cat-1', subcategoryId:'sub-2', price:24.99,  description:'Slim protective sleeve for laptops up to 15 inches.',          badge:'',     image:'' },
    { id:'p4', name:'Classic Oxford Shirt',  categoryId:'cat-2', subcategoryId:'sub-3', price:39.99,  description:'Crisp cotton oxford shirt, perfect for any occasion.',          badge:'',     image:'' },
    { id:'p5', name:'Summer Floral Dress',   categoryId:'cat-2', subcategoryId:'sub-4', price:54.99,  description:'Light, breezy floral dress for warm days.',                    badge:'Sale', image:'' },
    { id:'p6', name:"Chef's Knife Set",      categoryId:'cat-3', subcategoryId:'sub-5', price:89.99,  description:'Professional 5-piece knife set with bamboo block.',            badge:'',     image:'' },
    { id:'p7', name:'USB-C Hub 7-in-1',      categoryId:'cat-1', subcategoryId:'sub-2', price:34.99,  description:'Expand your laptop with 7 ports incl. HDMI, USB, SD card.',   badge:'New',  image:'' },
    { id:'p8', name:'Linen Chino Pants',     categoryId:'cat-2', subcategoryId:'sub-3', price:44.99,  description:'Relaxed-fit linen chinos ideal for summer.',                   badge:'',     image:'' },
  ]);

  LS.set('shop_payment_methods', [
    { id:'pm1', name:'Bank Transfer', feePercent:0,   active:true },
    { id:'pm2', name:'PayPal',        feePercent:3.5, active:true },
    { id:'pm3', name:'Credit Card',   feePercent:2.5, active:true },
  ]);

  LS.set('shop_coupons', [
    { id:'c1', code:'SAVE10', type:'percent', value:10, active:true },
    { id:'c2', code:'FLAT5',  type:'fixed',   value:5,  active:true },
  ]);

  LS.set('shop_banners', [
    { id:'b1', eyebrow:'Summer Sale',  title:'Up to 40% Off Selected Items',   subtitle:"Shop our seasonal deals before they're gone.", cta:'Shop Now', image:'' },
    { id:'b2', eyebrow:'New Arrivals', title:'Fresh Styles Just Landed',        subtitle:'Discover the latest additions to our collection.', cta:'Explore', image:'' },
  ]);

  LS.set('shop_promos', [
    { id:'pr1', eyebrow:'Free Shipping',    title:'Order over $50 and get free delivery',    subtitle:'Valid on all local orders this month.', cta:'View Products', image:'' },
    { id:'pr2', eyebrow:'Loyalty Rewards',  title:'Earn points with every purchase',          subtitle:'Join our rewards programme and save more.', cta:'Learn More', image:'' },
  ]);
}

/* ──────────────────────────────────────────────────────────
   EVENT LISTENERS
──────────────────────────────────────────────────────────── */

function bindAdminEvents() {
  // Sidebar nav links
  document.querySelectorAll('.admin-nav-link[data-page]').forEach(link => {
    link.addEventListener('click', () => adminNav(link.dataset.page));
  });

  // Sidebar toggle (mobile)
  document.getElementById('sidebar-toggle').addEventListener('click', () => {
    const sidebar = document.getElementById('admin-sidebar');
    if (sidebar.classList.contains('open')) {
      closeSidebar();
    } else {
      openSidebar();
    }
  });

  // Sidebar overlay (close on click)
  document.getElementById('sidebar-overlay').addEventListener('click', closeSidebar);

  // Confirm dialog buttons
  document.getElementById('confirm-cancel-btn').addEventListener('click', closeConfirm);
  document.getElementById('confirm-ok-btn').addEventListener('click', () => {
    if (typeof _confirmCallback === 'function') _confirmCallback();
    closeConfirm();
  });

  // Close confirm on backdrop click
  document.getElementById('confirm-dialog').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeConfirm();
  });

  // Keyboard: Escape closes confirm dialog
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeConfirm();
  });

  // Coupon code input: force uppercase
  const couponCodeInput = document.getElementById('coupon-code');
  if (couponCodeInput) {
    couponCodeInput.addEventListener('input', () => {
      couponCodeInput.value = couponCodeInput.value.toUpperCase();
    });
  }

  // Desktop: sidebar always open via CSS grid (no toggle needed)
  // But we still initialise the layout
  if (window.innerWidth >= 1024) {
    document.getElementById('admin-sidebar').classList.add('open');
  }
}

/* ──────────────────────────────────────────────────────────
   INIT
──────────────────────────────────────────────────────────── */

function adminInit() {
  seedIfEmpty();
  bindAdminEvents();
  renderDashboard();
}

document.addEventListener('DOMContentLoaded', adminInit);

/* ── Global Exposure (for inline onclick attributes) ─────── */
window.adminNav               = adminNav;
window.openBannerForm         = openBannerForm;
window.closeBannerForm        = closeBannerForm;
window.saveBanner             = saveBanner;
window.deleteBanner           = deleteBanner;
window.handleBannerImgUpload  = handleBannerImgUpload;
window.openPromoForm          = openPromoForm;
window.closePromoForm         = closePromoForm;
window.savePromo              = savePromo;
window.deletePromo            = deletePromo;
window.handlePromoImgUpload   = handlePromoImgUpload;
window.openCatForm            = openCatForm;
window.closeCatForm           = closeCatForm;
window.saveCategory           = saveCategory;
window.deleteCategory         = deleteCategory;
window.handleCatImgUpload     = handleCatImgUpload;
window.openSubcatForm         = openSubcatForm;
window.closeSubcatForm        = closeSubcatForm;
window.saveSubcategory        = saveSubcategory;
window.deleteSubcategory      = deleteSubcategory;
window.openProductForm        = openProductForm;
window.closeProductForm       = closeProductForm;
window.saveProduct            = saveProduct;
window.editProduct            = editProduct;
window.deleteProduct          = deleteProduct;
window.updateProdSubcatOptions= updateProdSubcatOptions;
window.handleProdImgUpload    = handleProdImgUpload;
window.removeProdImg          = removeProdImg;
window.saveStoreSettings      = saveStoreSettings;
window.saveMinFee             = saveMinFee;
window.savePaymentMethod      = savePaymentMethod;
window.editPaymentMethod      = editPaymentMethod;
window.deletePaymentMethod    = deletePaymentMethod;
window.togglePaymentActive    = togglePaymentActive;
window.resetPmForm            = resetPmForm;
window.saveCoupon             = saveCoupon;
window.editCoupon             = editCoupon;
window.deleteCoupon           = deleteCoupon;
window.toggleCouponActive     = toggleCouponActive;
window.resetCouponForm        = resetCouponForm;
window.saveAllSettings        = saveAllSettings;
window.clearAllData           = clearAllData;
window.clearCart              = clearCart;
