// Ms. Lil Baker — website order checkout
const Checkout = (() => {
  const money = value => `₹${Number(value || 0).toLocaleString('en-IN')}`;
  const esc = value => { const node = document.createElement('div'); node.textContent = value ?? ''; return node.innerHTML; };
  const getCart = () => JSON.parse(localStorage.getItem('mlb-cart') || '[]');

  let deliveryQuote = null;
  let quoteTimer = null;
  let quoteRequestId = 0;

  function setDeliveryDateMinimum() {
    const input = document.getElementById('deliveryDate');
    if (!input) return;
    const d = new Date();
    d.setHours(0,0,0,0);
    d.setDate(d.getDate() + 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const tomorrow = yyyy + '-' + mm + '-' + dd;
    input.min = tomorrow;
    if (!input.value || input.value < tomorrow) input.value = tomorrow;
  }

  function productSubtotal() {
    return getCart().reduce((sum,item) => sum + Number(item.price || 0), 0);
  }

  function setQuoteStatus(html, state='') {
    const el = document.getElementById('deliveryQuote');
    if (!el) return;
    el.className = `delivery-quote${state ? ' is-' + state : ''}`;
    el.innerHTML = html;
  }

  function renderSummary() {
    const summary = document.getElementById('orderSummary');
    const cart = getCart();
    if (!summary) return;

    const subtotal = productSubtotal();
    const lines = cart.map((item,i) =>
      `<div class="checkout-line"><span>${i+1}. ${esc(item.name)} <small>${esc(item.details||'')}${item.packaging ? ' · ' + esc(item.packaging==='Steel Tin' ? 'Premium Packaging: Steel Tin' : 'Standard Packaging: Cardboard Box') : ''}</small></span><strong>${money(item.price)}</strong></div>`
    ).join('');

    let deliveryLine = '';
    let totalLine = `<div class="checkout-total"><span>Delivery</span><strong>Enter address</strong></div>`;
    if (deliveryQuote?.eligible) {
      deliveryLine = `<div class="checkout-line"><span>Delivery <small>${deliveryQuote.distance_km} km from the bakery</small></span><strong>${money(deliveryQuote.delivery_fee)}</strong></div>`;
      totalLine = `<div class="checkout-total"><span>Total</span><strong>${money(subtotal + Number(deliveryQuote.delivery_fee || 0))}</strong></div>`;
    } else if (deliveryQuote && deliveryQuote.eligible === false) {
      totalLine = `<div class="checkout-total"><span>Total</span><strong>Contact us</strong></div>`;
    }

    summary.innerHTML = lines + `<div class="checkout-line"><span>Products</span><strong>${money(subtotal)}</strong></div>` + deliveryLine + totalLine;
  }

  function setSubmitEnabled(enabled) {
    const button = document.getElementById('submitOrderBtn');
    if (button) button.disabled = !enabled;
  }

  function resetDeliveryQuote() {
    deliveryQuote = null;
    quoteRequestId++;
    renderSummary();
    setSubmitEnabled(false);
  }

  async function quoteDelivery(address) {
    const client = window.supabase?.createClient(window.MSB_CONFIG?.url, window.MSB_CONFIG?.anonKey);
    const clean = address.trim();
    const requestId = ++quoteRequestId;

    if (clean.length < 8) {
      resetDeliveryQuote();
      setQuoteStatus('Enter your full delivery address to calculate the charge.');
      return;
    }

    if (!client) {
      resetDeliveryQuote();
      setQuoteStatus('Delivery calculator is unavailable right now.', 'error');
      return;
    }

    deliveryQuote = null;
    renderSummary();
    setSubmitEnabled(false);
    setQuoteStatus('Calculating your delivery charge…', 'loading');

    const { data, error } = await client.functions.invoke('delivery-quote', {
      body: { address: clean }
    });

    if (requestId !== quoteRequestId) return;

    if (error || !data) {
      console.error('Delivery quote error', error);
      setQuoteStatus('We couldn’t calculate delivery right now. Please check the address and try again.', 'error');
      return;
    }

    if (!data.eligible) {
      deliveryQuote = data;
      renderSummary();
      setSubmitEnabled(false);
      setQuoteStatus(`This address is ${Number(data.distance_km || 0).toFixed(2)} km away. ${esc(data.message || 'Please contact us to confirm delivery availability and charges.')}`, 'error');
      return;
    }

    deliveryQuote = data;
    renderSummary();
    setSubmitEnabled(Boolean(data.quote_token));
    setQuoteStatus(`<strong>${money(data.delivery_fee)}</strong> delivery · ${Number(data.distance_km).toFixed(2)} km from the bakery`, 'success');
  }

  function scheduleQuote(address) {
    clearTimeout(quoteTimer);
    quoteTimer = setTimeout(() => quoteDelivery(address), 350);
  }

  function openModal(){
    const cart=getCart();
    if(!cart.length){alert('Your bag is empty. Add a bake first.');return;}
    const modal=document.getElementById('orderModal');
    const form=document.getElementById('orderForm');
    deliveryQuote=null;
    quoteRequestId++;
    if(form?.address) form.address.value = '';
    renderSummary();
    setSubmitEnabled(false);
    setDeliveryDateMinimum();
    setQuoteStatus('Enter your full delivery address to calculate the charge.');
    modal.classList.add('active');
    modal.setAttribute('aria-hidden','false');
    document.getElementById('orderName')?.focus();
  }

  function closeModal(){
    const modal=document.getElementById('orderModal');
    modal?.classList.remove('active');
    modal?.setAttribute('aria-hidden','true');
  }

  async function submitOrder(event){
    event.preventDefault();
    const form=event.currentTarget;
    const button=document.getElementById('submitOrderBtn');
    const client=window.supabase?.createClient(window.MSB_CONFIG?.url,window.MSB_CONFIG?.anonKey);
    const cart=getCart();

    if(!cart.length){alert('Your bag is empty.');closeModal();return;}
    const name=form.name.value.trim(),phone=form.phone.value.trim();
    if(!name||!phone){alert('Please enter your name and phone number.');return;}
    if(!form.date.value){alert('Please select your preferred delivery date.');return;}
    if(form.date.value < form.date.min){alert('Same-day delivery is not available. Please choose tomorrow or a later date.');return;}
    if(!form.address.value.trim()){alert('Please enter your delivery address.');return;}
    if(!deliveryQuote?.eligible || !deliveryQuote?.quote_token){
      alert('Please wait for the delivery charge to be calculated.');
      return;
    }
    if(!client){alert('Order system is unavailable right now. Please try again shortly.');return;}

    button.disabled=true;
    button.textContent='Placing order…';

    const items=cart.flatMap(item=>Array.isArray(item.boxItems)
      ? item.boxItems.map(product=>({
          id:product.id,name:product.name,price:Number(product.price||0),
          base_price:Number(product.price||0),details:product.category||'',
          packaging:product.packaging||null,packaging_charge:0,qty:Number(product.qty||1)
        }))
      : [{
          id:item.id,name:item.name,price:Number(item.price||0),
          base_price:Number(item.basePrice??item.price??0),details:item.details||'',
          packaging:item.packaging||null,packaging_charge:Number(item.packagingCharge||0),qty:1
        }]
    );

    const {data,error}=await client.functions.invoke('place-order',{
      body:{
        customer_name:name,
        phone,
        email:form.email.value.trim()||null,
        requested_date:form.date.value||null,
        delivery_address:form.address.value.trim(),
        notes:form.notes.value.trim()||null,
        items,
        delivery_quote_token:deliveryQuote.quote_token
      }
    });

    if(error){
      console.error(error);
      const message=error.context ? await error.context.json().catch(()=>null) : null;
      const detail=message?.error || error.message || '';
      alert(detail.includes('expired') || detail.includes('changed')
        ? 'Your delivery quote needs to be refreshed. Please check the address again.'
        : 'We could not place the order. Please try again.');
      button.disabled=false;
      button.textContent='Place order';
      if(error.message?.includes('expired') || error.message?.includes('changed')) {
        deliveryQuote=null;
        renderSummary();
        setSubmitEnabled(false);
        scheduleQuote(form.address.value);
      }
      return;
    }

    const order=data?.order;
    if(!order?.order_id || !order?.order_code){
      console.error('Unexpected order response',data);
      alert('The order was received, but we could not generate its customer ID. Please contact the bakery.');
      button.disabled=false;
      button.textContent='Place order';
      return;
    }

    localStorage.removeItem('mlb-cart');
    if(window.syncCart)window.syncCart();
    closeModal();
    form.reset();
    deliveryQuote=null;
    document.getElementById('confirmationCode').textContent=order.order_code;
    const confirmation=document.getElementById('orderConfirmation');
    confirmation.classList.add('active');
    confirmation.setAttribute('aria-hidden','false');
    button.disabled=false;
    button.textContent='Place order';
  }

  document.addEventListener('DOMContentLoaded',()=>{
    document.getElementById('placeOrderBtn')?.addEventListener('click',openModal);
    setDeliveryDateMinimum();
    document.getElementById('closeOrderModal')?.addEventListener('click',closeModal);
    document.getElementById('orderModal')?.addEventListener('click',e=>{if(e.target.id==='orderModal')closeModal();});
    document.getElementById('orderForm')?.addEventListener('submit',submitOrder);
    document.getElementById('deliveryAddress')?.addEventListener('input',event=>scheduleQuote(event.target.value));
    document.getElementById('closeConfirmation')?.addEventListener('click',()=>{
      const c=document.getElementById('orderConfirmation');
      c?.classList.remove('active');
      c?.setAttribute('aria-hidden','true');
    });
  });
})();
