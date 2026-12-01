// Ms. Lil Baker — Admin Orders Control Room
const config = window.MSB_CONFIG || {};
const client = window.supabase?.createClient(config.url, config.anonKey);
const statusEl = document.querySelector('#adminStatus');
let rows = [];
const STATUSES = [
  { key:'new', label:'New orders', icon:'🔴' },
  { key:'accepted', label:'Accepted', icon:'🟡' },
  { key:'preparing', label:'Preparing', icon:'🟠' },
  { key:'ready', label:'Ready', icon:'🟢' },
  { key:'completed', label:'Delivered / Completed', icon:'✅' },
  { key:'rejected', label:'Rejected', icon:'❌' }
];
const NEXT_STATUS = { new:'accepted', accepted:'preparing', preparing:'ready', ready:'completed' };
const NEXT_LABEL = { new:'Accept order', accepted:'Start preparing', preparing:'Mark ready', ready:'Mark delivered' };
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const code=id=>`MLB-${String(id).padStart(4,'0')}`;
const money=n=>n==null?'Pending':`₹${Number(n).toLocaleString('en-IN')}`;
const fmtDate=d=>d?new Date(d+'T00:00:00').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric'}):'No date';
function filteredRows(){const q=(document.querySelector('#searchOrders')?.value||'').trim().toLowerCase(),sf=document.querySelector('#statusFilter')?.value||'all',df=document.querySelector('#dateFilter')?.value||'';return rows.filter(o=>{const hay=`${o.id} ${o.customer_name||''} ${o.phone||''}`.toLowerCase();return(!q||hay.includes(q))&&(sf==='all'||o.status===sf)&&(!df||o.requested_date===df)})}
function orderCard(o){
  const items=Array.isArray(o.items)?o.items.map(i=>`${esc(i.name)} × ${Number(i.qty)||1}${i.packaging?`<br><small>${esc(i.packaging==='Steel Tin'?'Premium Packaging: Steel Tin (+₹50)':'Standard Packaging: Cardboard Box')}</small>`:''}`).join('<br>'):'—';
  const phone=String(o.phone||'').replace(/\D/g,'');
  const wa=phone?`https://wa.me/${phone.length===10?'91'+phone:phone}?text=${encodeURIComponent(`Hi ${o.customer_name||'there'}, update regarding your Ms. Lil Baker order ${code(o.id)}: your order is now ${(o.status||'new').toUpperCase()}.`)}`:'#';
  const next=NEXT_STATUS[o.status];
  const nextLabel=NEXT_LABEL[o.status];
  const isNew=o.status==='new';
  const hasAction=Boolean(next)||isNew;
  return `<article class="order-card status-${esc(o.status||'new')}">
    <div class="order-card-top"><div><strong>${code(o.id)}</strong><span>${new Date(o.created_at).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})}</span></div><span class="order-pill">${STATUSES.find(s=>s.key===o.status)?.icon||'•'} ${esc(o.status||'new')}</span></div>
    <div class="customer-name">${esc(o.customer_name)}</div>
    <div class="order-meta">📅 ${fmtDate(o.requested_date)}<br>📞 ${esc(o.phone)}${o.delivery_distance_km!=null?`<br>🚚 ${Number(o.delivery_distance_km).toFixed(2)} km · ${money(o.delivery_fee)}`:""}${o.delivery_address?`<br>📍 ${esc(o.delivery_address)}`:""}</div>
    <div class="order-items">${items}</div>
    <div class="order-bottom"><div><small>Delivery: ${money(o.delivery_fee)}</small><strong>${money(o.total_amount)}</strong></div>${phone?`<a class="btn-wa-sm" href="${wa}" target="_blank" rel="noopener">WhatsApp</a>`:''}</div>
    ${hasAction?`<div class="order-actions">
      ${next?`<button class="btn-move" data-id="${o.id}" data-status="${next}">${nextLabel} →</button>`:''}
      ${isNew?`<button class="btn-reject-order" data-id="${o.id}">Reject</button>`:''}
      ${next?`<select class="mini-status" data-id="${o.id}"><option value="">More actions…</option><option value="${next}">Move to ${NEXT_LABEL[o.status]}</option>${isNew?'<option value="rejected">Reject order</option>':''}</select>`:''}
    </div>`:''}
  </article>`;
}
function render(){const list=filteredRows();STATUSES.forEach(s=>{const col=document.querySelector(`[data-column="${s.key}"]`);if(!col)return;const matching=list.filter(o=>o.status===s.key);col.innerHTML=matching.length?matching.map(orderCard).join(''):`<div class="column-empty">No ${s.label.toLowerCase()}.</div>`;const count=document.querySelector(`[data-count="${s.key}"]`);if(count)count.textContent=matching.length});document.querySelectorAll('.btn-move').forEach(b=>b.onclick=()=>setStatus(b.dataset.id,b.dataset.status));document.querySelectorAll('.btn-reject-order').forEach(b=>b.onclick=()=>setStatus(b.dataset.id,'rejected'));document.querySelectorAll('.mini-status').forEach(s=>s.onchange=()=>{if(s.value)setStatus(s.dataset.id,s.value)});updateStats()}
function updateStats(){const count=k=>rows.filter(o=>o.status===k).length;document.querySelector('#statNew').textContent=count('new');document.querySelector('#statPreparing').textContent=count('accepted')+count('preparing');document.querySelector('#statReady').textContent=count('ready');document.querySelector('#statToday').textContent=rows.filter(o=>String(o.created_at||'').slice(0,10)===new Date().toISOString().slice(0,10)).length}
async function setStatus(id,newStatus){const order=rows.find(o=>String(o.id)===String(id));if(!order||!client)return;const old=order.status;if(old===newStatus)return;const allowed=old==='new'?['accepted','rejected']:old==='accepted'?['preparing']:old==='preparing'?['ready']:old==='ready'?['completed']:[];if(!allowed.includes(newStatus)){if(statusEl)statusEl.textContent=`That status change isn't allowed for ${code(id)}.`;return}const{error}=await client.from('orders').update({status:newStatus}).eq('id',id);if(error){alert('Could not update order: '+error.message);return}order.status=newStatus;render();if(statusEl)statusEl.textContent=`${code(id)} moved from ${old} → ${newStatus}.`}
async function load(){if(!client){if(statusEl)statusEl.textContent='Supabase client unavailable.';return}const{data:{session}}=await client.auth.getSession();if(!session){location.href='admin-login.html?next=admin.html';return}const{data,error}=await client.from('orders').select('*').order('created_at',{ascending:false});if(error){console.error(error);if(statusEl)statusEl.textContent='Failed to load live orders.';return}rows=data||[];render();if(statusEl)statusEl.textContent=`Live • ${rows.length} total order${rows.length===1?'':'s'} • automatically refreshing`}
document.querySelector('#refresh')?.addEventListener('click',load);document.querySelector('#logout')?.addEventListener('click',async()=>{await client.auth.signOut();location.href='admin-login.html'});['searchOrders','statusFilter','dateFilter'].forEach(id=>document.querySelector('#'+id)?.addEventListener('input',render));document.querySelector('#clearFilters')?.addEventListener('click',()=>{['searchOrders','dateFilter'].forEach(id=>{const e=document.querySelector('#'+id);if(e)e.value=''});const s=document.querySelector('#statusFilter');if(s)s.value='all';render()});load();setInterval(load,5000);
