const config = window.MSB_CONFIG || {};
const sb = window.supabase?.createClient(config.url, config.anonKey) || null;

let allProducts = [];
let cart = JSON.parse(localStorage.getItem('mlb-cart') || '[]');
let activeCat = 'all';
let query = '';
const collapsedCategories = new Set();
let site = {
  hero_url: 'images/cake-01.jpg', story_url: 'images/cake-02.jpg',
  gallery_urls: Array.from({length:18}, (_, i) => `images/cake-${String(i + 1).padStart(2, '0')}.jpg`),
  gallery_names: Array.from({length:18}, (_, i) => `Cake ${String(i + 1).padStart(2, '0')}`),
  hero_eyebrow: 'Baked fresh in Delhi', hero_title: 'Little cakes. Big feelings.',
  hero_description: 'Handmade celebration cakes, brownies and cheesecakes — made in small batches, finished with a whole lot of care.',
  gallery_eyebrow: 'A little visual sugar', gallery_title: 'Made to be stared at.',
  gallery_description: 'Fresh bakes from the kitchen. A collection that keeps growing.',
  story_eyebrow: 'A little about Ms. Lil Baker', story_title: 'From a home kitchen to your celebration.',
  story_description: 'Every order is made with attention to the little details — from everyday cravings to birthdays, gifting and the moments that deserve cake.',
  whatsapp_number: '7838165803', logo_url: null
};

const money = value => `₹${Number(value || 0).toLocaleString('en-IN')}`;
const esc = value => { const node = document.createElement('div'); node.textContent = value ?? ''; return node.innerHTML; };

function saveCart(){ localStorage.setItem('mlb-cart', JSON.stringify(cart)); }
function syncCart(){
  const count = document.getElementById('cartCount'), subtotal = document.getElementById('cartSubtotal');
  if(count) count.textContent = cart.length;
  if(subtotal) subtotal.textContent = money(cart.reduce((sum, item) => sum + Number(item.price || 0), 0));
  saveCart();
}
function renderCart(){
  const box = document.getElementById('cartItemsContainer'); if(!box) return;
  if(!cart.length){ box.innerHTML = '<div class="empty-cart"><div class="empty-heart">♡</div><h4>Your basket is waiting.</h4><p>Add a little something sweet.</p></div>'; syncCart(); return; }
  box.innerHTML = cart.map((item,index) => `<div class="cart-line"><div><strong>${esc(item.name)}</strong><small>${esc(item.details || 'Freshly baked to order')}${item.packaging? ' · '+esc(item.packaging==='Steel Tin'?'Premium Packaging: Steel Tin':'Standard Packaging: Cardboard Box'):''}</small><b>${money(item.price)}</b>${item.packagingCharge?'<small>Includes '+money(item.packagingCharge)+' premium packaging</small>':''}</div><button type="button" data-remove="${index}">Remove</button></div>`).join(''); syncCart();
}
function openCart(){ renderCart(); document.getElementById('cartDrawer')?.classList.add('active'); document.getElementById('cartOverlay')?.classList.add('active'); }
function closeCart(){ document.getElementById('cartDrawer')?.classList.remove('active'); document.getElementById('cartOverlay')?.classList.remove('active'); }

function fallbackProducts(){
  const photos = site.gallery_urls;
  return [
    {id:'sample-1',name:'Chocolate Hazelnut Cake',description:'Rich chocolate cake finished with a little crunch.',category:'Cakes',price:900,photo_url:photos[0]},
    {id:'sample-2',name:'Berry Cheesecake',description:'Creamy cheesecake with a bright berry finish.',category:'Cheesecakes',price:950,photo_url:photos[1]},
    {id:'sample-3',name:'The Baker’s Special',description:'A small-batch surprise from the kitchen.',category:'Cakes',price:1100,photo_url:photos[2]},
    {id:'sample-4',name:'Something Berry Sweet',description:'Soft, creamy and made for celebrations.',category:'Cheesecakes',price:1050,photo_url:photos[3]}
  ];
}
function renderProducts(){
  const grid=document.getElementById('productGrid'); if(!grid) return;
  let list=activeCat==='all'?allProducts:allProducts.filter(p=>(p.category||'').toLowerCase()===activeCat.toLowerCase());
  if(query) list=list.filter(p=>(`${p.name||''} ${p.description||''} ${p.category||''}`).toLowerCase().includes(query.toLowerCase()));
  if(!list.length){grid.innerHTML='<div class="empty-cart"><h4>Nothing here yet.</h4><p>Try another search.</p></div>';return;}
  const categoryOrder=['Cakes','Tins','Tubs','Brownies','Cheesecakes','Cookies'];
  const categoryLabel=category=>category==='Cakes'?'Tea Time Cakes':category;
  const grouped={};
  list.forEach(p=>{const category=p.category||'Other';(grouped[category] ||= []).push(p);});
  const categories=activeCat==='all' ? [...categoryOrder.filter(cat=>grouped[cat]), ...Object.keys(grouped).filter(cat=>!categoryOrder.includes(cat))] : [activeCat];
  grid.innerHTML=categories.map(category=>{
    const products=grouped[category]||[]; if(!products.length)return '';
    const isCollapsed=collapsedCategories.has(category); return `<section class="menu-category${isCollapsed?' collapsed':''}" data-category="${esc(category)}"><button class="menu-category-toggle" type="button" data-toggle-category="${esc(category)}" aria-expanded="${!isCollapsed}"><span class="menu-category-title">${esc(categoryLabel(category))}</span><span class="category-chevron" aria-hidden="true">⌄</span></button><div class="menu-category-list">${products.map((p,index)=>{const src=p.photo_url||site.gallery_urls[index%site.gallery_urls.length];return `<article class="product-card" data-id="${esc(p.id)}"><div class="product-thumb${String(p.name||'').trim().toLowerCase()==='strawberry chocolate cloud cake'?' strawberry-cloud-zoom':''}"><img src="${esc(src)}" alt="${esc(p.name||'Fresh bake')}" loading="lazy"><span class="product-tag">${esc(categoryLabel(p.category||'Fresh bake'))}</span><span class="view-pill">View ↗</span></div><div class="product-details"><h3 class="product-title">${esc(p.name||'Fresh bake')}</h3><p class="product-desc">${esc(p.description||'Handmade and freshly prepared to order.')}</p><div class="product-footer"><span class="product-price">${money(p.price)}</span><button class="add-btn" type="button" data-add="${esc(p.id)}">Add +</button></div></div></article>`}).join('')}</div></section>`;
  }).join('');
  grid.querySelectorAll('[data-toggle-category]').forEach(toggle=>{
    toggle.addEventListener('click',()=>{
      const category=toggle.dataset.toggleCategory;
      const section=toggle.closest('.menu-category');
      const collapsed=section?.classList.toggle('collapsed') ?? false;
      toggle.setAttribute('aria-expanded',String(!collapsed));
      if(collapsed) collapsedCategories.add(category); else collapsedCategories.delete(category);
    });
  });
}
async function fetchProducts(){
  if(!sb){allProducts=fallbackProducts();renderProducts();return;}
  const {data,error}=await sb.from('products').select('*').eq('is_available',true).order('created_at',{ascending:false});
  if(error){console.warn('Menu fetch failed; showing preview catalogue.',error);allProducts=fallbackProducts();renderProducts();return;}
  allProducts=data?.length?data:fallbackProducts();renderProducts();
}
async function fetchSiteSettings(){
  if(!sb)return;
  const {data,error}=await sb.from('site_settings').select('*').eq('id',1).single();
  if(error){console.warn('Site settings fetch failed; using built-in defaults.',error);return;}
  site={...site,...data};
  if(!Array.isArray(site.gallery_urls)||!site.gallery_urls.length) site.gallery_urls=Array.from({length:18},(_,i)=>`images/cake-${String(i+1).padStart(2,'0')}.jpg`);
  if(!Array.isArray(site.gallery_names)) site.gallery_names=site.gallery_urls.map((_,i)=>`Cake ${String(i+1).padStart(2,'0')}`);
}
function productById(id){return allProducts.find(p=>String(p.id)===String(id));}
function addProduct(id){
  const product=productById(id);if(!product)return;
  if(String(product.category||'').trim().toLowerCase()==='tins'){openPackagingChoice(product);return;}
  addProductToCart(product,null,0);
}
function addProductToCart(product,packaging,packagingCharge){
  const basePrice=Number(product.price||0),extra=Number(packagingCharge||0);
  cart.push({id:product.id,name:product.name||'Fresh bake',basePrice,packaging,packagingCharge:extra,price:basePrice+extra,details:product.category||''});
  openCart();
}
function openPackagingChoice(product){
  let modal=document.getElementById('packagingChoiceModal');
  if(!modal){
    modal=document.createElement('div');modal.id='packagingChoiceModal';modal.className='packaging-choice-overlay';
    modal.innerHTML='<div class="packaging-choice-card" role="dialog" aria-modal="true" aria-labelledby="packagingChoiceTitle"><button type="button" class="packaging-choice-close" aria-label="Close">×</button><span class="eyebrow">A little packaging choice</span><h2 id="packagingChoiceTitle">Choose your packaging</h2><p class="packaging-choice-product"></p><button type="button" class="packaging-option" data-packaging="standard"><span><strong>Standard Packaging</strong><small>Cardboard Box</small></span><b>Included</b></button><button type="button" class="packaging-option" data-packaging="premium"><span><strong>Premium Packaging</strong><small>Steel Tin</small></span><b>+ ₹50</b></button><p class="packaging-choice-note">Premium packaging adds ₹50 to this cookie tin.</p></div>';
    document.body.appendChild(modal);
    const style=document.createElement('style');style.textContent='.packaging-choice-overlay{position:fixed;inset:0;z-index:500;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(35,22,18,.56);backdrop-filter:blur(7px)}.packaging-choice-overlay.active{display:flex}.packaging-choice-card{position:relative;width:min(440px,100%);padding:28px;background:var(--paper,#fffaf5);border:1px solid var(--line,#eadbd2);border-radius:22px;box-shadow:0 24px 70px rgba(35,22,18,.25)}.packaging-choice-card h2{font-family:var(--display,Georgia);font-size:30px;line-height:1.1;margin:10px 0}.packaging-choice-product{color:var(--muted,#806d65);font-size:13px;margin:0 0 18px}.packaging-choice-close{position:absolute;right:15px;top:13px;border:0;background:transparent;font-size:27px;cursor:pointer}.packaging-option{width:100%;display:flex;align-items:center;justify-content:space-between;gap:12px;text-align:left;padding:15px;margin:8px 0;border:1px solid var(--line,#eadbd2);border-radius:13px;background:#fff;cursor:pointer;color:var(--ink,#34231f)}.packaging-option:hover,.packaging-option:focus{border-color:var(--berry,#9c4d5e);outline:0}.packaging-option span{display:grid;gap:4px}.packaging-option small,.packaging-choice-note{color:var(--muted,#806d65);font-size:12px}.packaging-choice-note{margin:12px 0 0}@media(max-width:480px){.packaging-choice-card{padding:23px 18px}}';document.head.appendChild(style);
    modal.addEventListener('click',event=>{
      if(event.target===modal||event.target.closest('.packaging-choice-close')){modal.classList.remove('active');return;}
      const option=event.target.closest('[data-packaging]');if(!option)return;
      const selected=modal._product, premium=option.dataset.packaging==='premium';
      modal.classList.remove('active');addProductToCart(selected,premium?'Steel Tin':'Cardboard Box',premium?50:0);
    });
  }
  modal._product=product;
  modal.querySelector('.packaging-choice-product').textContent=product.name||'Cookie tin';
  modal.classList.add('active');
}
function openProduct(product){
  const src=product.photo_url||site.gallery_urls[0],modal=document.getElementById('productModal'),content=document.getElementById('productModalContent');if(!modal||!content)return;
  content.innerHTML=`<div class="modal-photo${String(product.name||'').trim().toLowerCase()==='strawberry chocolate cloud cake'?' strawberry-cloud-zoom':''}"><img src="${esc(src)}" alt="${esc(product.name||'Fresh bake')}"></div><div class="modal-info"><div class="eyebrow">${esc(product.category==='Cakes'?'Tea Time Cakes':(product.category||'Fresh bake'))}</div><h2>${esc(product.name||'Fresh bake')}</h2><p>${esc(product.description||'Handmade and freshly prepared to order.')}</p><div class="modal-price">${money(product.price)}</div><button class="btn primary" type="button" data-modal-add="${esc(product.id)}">Add to bag +</button></div>`;
  modal.classList.add('active');modal.setAttribute('aria-hidden','false');
}
function closeProduct(){const modal=document.getElementById('productModal');modal?.classList.remove('active');modal?.setAttribute('aria-hidden','true');}

function initQuiz(){
  const quiz=document.getElementById('bakeQuiz');if(!quiz)return;
  const steps=[...quiz.querySelectorAll('.quiz-step')],stepLabel=document.getElementById('quizStepLabel'),progress=document.getElementById('quizProgressBar'),result=document.getElementById('quizResult');
  let step=0;const answers={};
  const showStep=index=>{steps.forEach((item,i)=>item.classList.toggle('active',i===index));if(stepLabel)stepLabel.textContent=`${String(index+1).padStart(2,'0')} / 03`;if(progress)progress.style.width=`${((index+1)/steps.length)*100}%`;};
  const scoreProduct=product=>{
    const text=`${product.name||''} ${product.description||''} ${product.category||''}`.toLowerCase(),category=String(product.category||'').toLowerCase();let score=0;
    if(answers.occasion==='celebration')score+=category==='cakes'?4:2;
    if(answers.occasion==='gifting')score+=category==='cheesecakes'||category==='cakes'?3:2;
    if(answers.occasion==='craving')score+=category==='brownies'||category==='cookies'?4:2;
    if(answers.flavour==='chocolate'&&/chocolate|cocoa|mud|truffle|brownie|hazelnut|biscoff/.test(text))score+=5;
    if(answers.flavour==='fruit'&&/berry|strawberr|fruit|mango|lemon|raspberr|blueberr/.test(text))score+=5;
    if(answers.flavour==='anything')score+=2;
    if(answers.sweetness==='light')score+=/cheesecake|berry|fruit|lemon/.test(text)?3:1;
    if(answers.sweetness==='classic')score+=2;
    if(answers.sweetness==='indulgent')score+=/chocolate|mud|truffle|brownie|biscoff|hazelnut/.test(text)?4:2;
    return score;
  };
  const showResult=()=>{
    const pool=allProducts.length?allProducts:fallbackProducts(),recommended=[...pool].sort((a,b)=>scoreProduct(b)-scoreProduct(a))[0];
    const reason=answers.flavour==='chocolate'?'You were leaning rich and chocolatey, so this felt like the natural pick.':answers.flavour==='fruit'?'You were after something fresher and brighter, so this felt like a lovely match.':answers.occasion==='craving'?'You said no reason needed — we picked a little treat for the moment.':'A lovely all-rounder for the kind of sweet moment you described.';
    result.innerHTML=`<div class="quiz-result-inner"><span class="quiz-kicker">Your sweet match</span><div class="quiz-result-card"><img src="${esc(recommended.photo_url||site.gallery_urls[0])}" alt="${esc(recommended.name||'Recommended bake')}"><div><small>WE THINK YOU'LL LOVE</small><h3>${esc(recommended.name||'Fresh bake')}</h3><p>${esc(recommended.description||reason)}</p><strong>${money(recommended.price)}</strong></div></div><p class="quiz-reason">${esc(reason)}</p><div class="quiz-result-actions"><button class="btn primary" type="button" data-quiz-add="${esc(recommended.id)}">Add to bag +</button><button class="quiz-reset" type="button" id="quizReset">Take it again</button></div></div>`;
    result.classList.add('show');steps.forEach(item=>item.classList.remove('active'));if(stepLabel)stepLabel.textContent='DONE';if(progress)progress.style.width='100%';
  };
  quiz.addEventListener('click',event=>{
    const option=event.target.closest('.quiz-options button');
    if(option){const key=step===0?'occasion':step===1?'flavour':'sweetness';answers[key]=option.dataset.answer;option.parentElement.querySelectorAll('button').forEach(btn=>btn.classList.remove('selected'));option.classList.add('selected');if(step<steps.length-1){step+=1;showStep(step);}else showResult();return;}
    const add=event.target.closest('[data-quiz-add]');if(add){addProduct(add.dataset.quizAdd);return;}
    if(event.target.closest('#quizReset')){step=0;Object.keys(answers).forEach(key=>delete answers[key]);result.classList.remove('show');result.innerHTML='';quiz.querySelectorAll('.quiz-options button').forEach(btn=>btn.classList.remove('selected'));showStep(0);}
  });
  showStep(0);
}
function initGallery(){
  const hero=document.getElementById('heroPhoto'),story=document.getElementById('storyPhoto');if(hero)hero.src=site.hero_url||site.gallery_urls[0]||'images/cake-01.jpg';if(story)story.src=site.story_url||site.gallery_urls[1]||site.gallery_urls[0]||'images/cake-02.jpg';
  const rail=document.getElementById('photoRail');if(!rail)return;rail.innerHTML=site.gallery_urls.map((src,index)=>{const name=site.gallery_names[index]||`Cake ${String(index+1).padStart(2,'0')}`;return `<button class="gallery-tile" type="button" data-gallery-src="${esc(src)}" aria-label="Open ${esc(name)}"><img src="${esc(src)}" alt="${esc(name)}" loading="lazy"><span>${esc(name)}</span></button>`;}).join('');
}
function applyBranding(){
  document.querySelectorAll('[data-site-brand]').forEach(brand=>{
    const image=brand.querySelector('.site-logo');
    const hasLogo=Boolean(site.logo_url);
    brand.classList.toggle('has-custom-logo',hasLogo);
    if(image){
      image.hidden=!hasLogo;
      if(hasLogo) image.src=site.logo_url;
      else image.removeAttribute('src');
    }
  });
}
function applySiteCopy(){const set=(id,value)=>{const el=document.getElementById(id);if(el&&value)el.textContent=value;};set('heroEyebrowText',site.hero_eyebrow);set('heroTitleText',site.hero_title);set('heroDescriptionText',site.hero_description);set('galleryEyebrowText',site.gallery_eyebrow);set('galleryTitleText',site.gallery_title);set('galleryDescriptionText',site.gallery_description);set('storyEyebrowText',site.story_eyebrow);set('storyTitleText',site.story_title);set('storyDescriptionText',site.story_description);}
function openLightbox(src){const box=document.getElementById('lightbox'),image=document.getElementById('lightboxImage');if(!box||!image)return;image.src=src;box.classList.add('active');}
function closeLightbox(){document.getElementById('lightbox')?.classList.remove('active');}

document.addEventListener('click',event=>{
  const add=event.target.closest('[data-add]');if(add){event.stopPropagation();addProduct(add.dataset.add);return;}
  const remove=event.target.closest('[data-remove]');if(remove){cart.splice(Number(remove.dataset.remove),1);renderCart();return;}
  const modalAdd=event.target.closest('[data-modal-add]');if(modalAdd){addProduct(modalAdd.dataset.modalAdd);closeProduct();return;}
  const tile=event.target.closest('[data-gallery-src]');if(tile){openLightbox(tile.dataset.gallerySrc);return;}
  const card=event.target.closest('.product-card');if(card&&!event.target.closest('button')){const product=productById(card.dataset.id);if(product)openProduct(product);}
});

document.addEventListener('DOMContentLoaded',async()=>{
  const quizCss=document.createElement('link');quizCss.rel='stylesheet';quizCss.href='quiz.css';document.head.appendChild(quizCss);
  await fetchSiteSettings();applyBranding();applySiteCopy();initGallery();renderCart();fetchProducts();initQuiz();
  document.getElementById('mainBrand')?.addEventListener('click',event=>{
    event.preventDefault();
    window.scrollTo({top:0,behavior:'smooth'});
    history.replaceState(null,'','#top');
  });
  document.getElementById('categoryTabs')?.addEventListener('click',event=>{const button=event.target.closest('button');if(!button)return;document.querySelectorAll('.filters button').forEach(item=>item.classList.remove('active'));button.classList.add('active');activeCat=button.dataset.cat;renderProducts();});
  document.getElementById('searchInput')?.addEventListener('input',event=>{query=event.target.value;renderProducts();});
  document.getElementById('cartBtn')?.addEventListener('click',openCart);document.getElementById('closeCart')?.addEventListener('click',closeCart);document.getElementById('cartOverlay')?.addEventListener('click',closeCart);
  document.getElementById('closeProduct')?.addEventListener('click',closeProduct);document.getElementById('productModal')?.addEventListener('click',event=>{if(event.target.id==='productModal')closeProduct();});
  document.getElementById('closeLightbox')?.addEventListener('click',closeLightbox);document.getElementById('lightbox')?.addEventListener('click',event=>{if(event.target.id==='lightbox')closeLightbox();});
  document.getElementById('whatsappCheckoutBtn')?.addEventListener('click',()=>{if(!cart.length)return;const total=cart.reduce((sum,item)=>sum+Number(item.price||0),0),number=String(site.whatsapp_number||'').replace(/\D/g,'');if(!number)return;const text='Hi Ms. Lil Baker! 🧁\nI would like to order:\n\n'+cart.map((item,i)=>`${i+1}. ${item.name} — ${money(item.price)}${item.details?` (${item.details})`:''}${item.packaging?` | ${item.packaging==='Steel Tin'?'Premium Packaging: Steel Tin (+₹50)':'Standard Packaging: Cardboard Box'}`:''}`).join('\n')+`\n\nTotal: ${money(total)}\nPlease confirm availability!`;window.open(`https://wa.me/${number}?text=${encodeURIComponent(text)}`,'_blank','noopener');});
});
