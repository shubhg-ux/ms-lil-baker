// Ms. Lil Baker — fixed four-piece Build-a-Box
(() => {
  const BOX_SIZE = 4;
  const selected = new Map();
  let products = [];

  const money = value => `₹${Number(value || 0).toLocaleString('en-IN')}`;
  const esc = value => { const node = document.createElement('div'); node.textContent = value ?? ''; return node.innerHTML; };
  const availableProducts = () => products;
  const count = () => [...selected.values()].reduce((sum, qty) => sum + qty, 0);
  const total = () => [...selected.entries()].reduce((sum, [id, qty]) => {
    const product = products.find(item => String(item.id) === id);
    return sum + Number(product?.price || 0) * qty;
  }, 0);

  function render() {
    const shell = document.getElementById('boxBuilder');
    if (!shell) return;
    const available = availableProducts();
    if (!available.length) {
      shell.innerHTML = `<div class="box-empty"><span class="box-empty-mark">✦</span><h3>The menu is getting ready.</h3><p>Available bakes will appear here as soon as the menu is loaded.</p><a class="text-link" href="#menu">See the current menu <span>→</span></a></div>`;
      return;
    }
    const filled = count();
    shell.innerHTML = `<div class="box-builder-top"><div><span class="box-kicker">01 · Your four-piece box</span><h3>Choose any four bakes.</h3><p class="box-builder-hint">Mix and match anything from the menu. Four pieces, your way.</p></div><div class="box-fixed-size"><strong>4</strong><small>pieces per box</small></div></div><div class="box-builder-grid"><div class="treat-picker"><div class="box-kicker">02 · Pick from the full menu</div><div class="treat-list">${available.map(product => {
      const qty = selected.get(String(product.id)) || 0;
      return `<article class="treat-card ${qty ? 'chosen' : ''}"><img src="${esc(product.photo_url || '')}" alt="${esc(product.name || 'Bake')}" loading="lazy"><div class="treat-info"><strong>${esc(product.name || 'Bake')}</strong><small>${money(product.price)} each · ${esc(product.category || 'Menu')}</small></div><div class="treat-controls"><button type="button" data-treat-minus="${esc(product.id)}" aria-label="Remove one" ${qty ? '' : 'disabled'}>−</button><b>${qty}</b><button type="button" data-treat-plus="${esc(product.id)}" aria-label="Add one" ${filled >= BOX_SIZE ? 'disabled' : ''}>+</button></div></article>`;
    }).join('')}</div></div><div class="box-preview-wrap"><div class="box-preview-label">YOUR BOX · <span>${filled}/${BOX_SIZE}</span></div><div class="treat-box ${filled ? 'has-treats' : ''}"><div class="box-lid"><span>MS. LIL BAKER</span></div><div class="box-inside">${[...selected.entries()].flatMap(([id, qty]) => {
      const product = available.find(item => String(item.id) === id);
      return Array.from({length: qty}, () => `<span class="box-treat" title="${esc(product?.name || 'Bake')}">${esc((product?.name || 'Bake').slice(0,2).toUpperCase())}</span>`);
    }).join('') || '<span class="box-placeholder">pick four bakes<br>to fill your box</span>'}</div></div><div class="box-total"><span><small>${filled} of ${BOX_SIZE} pieces selected</small><strong>${money(total())}</strong></span><button class="btn primary" type="button" id="addBoxToBag" ${filled === BOX_SIZE ? '' : 'disabled'}>Add box to bag +</button></div></div></div>`;
  }

  async function loadProducts() {
    const config = window.MSB_CONFIG || {};
    const client = window.supabase?.createClient(config.url, config.anonKey);
    if (!client) return render();
    const { data, error } = await client.from('products').select('*').eq('is_available', true).order('created_at', {ascending:false});
    if (!error) products = data || [];
    render();
  }

  function addBox() {
    if (count() !== BOX_SIZE) return;
    const boxItems = [...selected.entries()].map(([id, qty]) => {
      const product = products.find(item => String(item.id) === id);
      const isTin = String(product?.category || '').trim().toLowerCase() === 'tins';
      return {
        id: product.id,
        name: product.name || 'Bake',
        qty,
        price: Number(product.price || 0),
        category: product.category || '',
        packaging: isTin ? 'Cardboard Box' : null
      };
    });
    const details = boxItems.map(item => `${item.name} × ${item.qty}`).join(' · ');
    const cart = JSON.parse(localStorage.getItem('mlb-cart') || '[]');
    cart.push({
      id: `box-${Date.now()}`,
      name: 'Build-a-Box · 4 pieces',
      price: total(),
      details,
      boxItems
    });
    localStorage.setItem('mlb-cart', JSON.stringify(cart));
    const badge = document.getElementById('cartCount');
    if (badge) badge.textContent = Number(badge.textContent || 0) + 1;
    const button = document.getElementById('addBoxToBag');
    if (button) { button.textContent = 'Added ✓'; button.disabled = true; }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const shell = document.getElementById('boxBuilder');
    if (!shell) return;
    document.addEventListener('click', event => {
      const plus = event.target.closest('[data-treat-plus]');
      if (plus) {
        if (count() >= BOX_SIZE) return;
        const id = String(plus.dataset.treatPlus);
        selected.set(id, (selected.get(id) || 0) + 1);
        render();
        return;
      }
      const minus = event.target.closest('[data-treat-minus]');
      if (minus) {
        const id = String(minus.dataset.treatMinus);
        const qty = selected.get(id) || 0;
        if (qty <= 1) selected.delete(id); else selected.set(id, qty - 1);
        render();
        return;
      }
      if (event.target.closest('#addBoxToBag')) addBox();
    });
    loadProducts();
  });
})();
