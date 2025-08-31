// Receive booking request, optionally create Stripe Checkout for 10% deposit, SMS via Twilio, emails via SendGrid.
export default async (req, context) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }
  const body = await req.json().catch(()=>({}));
  const { name, email, phone, guests, startDate, endDate, notes, nights, estimateTotal } = body || {};

  if(!name || !email || !phone || !startDate || !endDate){
    return new Response(JSON.stringify({ ok:false, error:'missing_fields' }), { status: 400, headers:{'content-type':'application/json'} });
  }

  // ENV
  const hostPhone = process.env.HOST_PHONE;      // +386...
  const fromSms   = process.env.TWILIO_FROM;     // +1...
  const accSid    = process.env.TWILIO_ACCOUNT_SID;
  const auth      = process.env.TWILIO_AUTH_TOKEN;

  const sendgridKey = process.env.SENDGRID_API_KEY;
  const fromEmail   = process.env.FROM_EMAIL || 'noreply@villa-lia.local';
  const hostEmail   = process.env.HOST_EMAIL || 'owner@example.com';

  const stripeKey        = process.env.STRIPE_SECRET_KEY; // sk_live_...
  const depositPercent   = Number(process.env.DEPOSIT_PERCENT || '10'); // default 10%
  const autoSendDeposit  = process.env.DEPOSIT_AUTO_EMAIL_TO_GUEST === '1'; // default off

  // Estimate deposit (round to whole EUR)
  let deposit = estimateTotal ? Math.max(1, Math.round(estimateTotal * (depositPercent/100))) : null;

  // Site origin for redirect URLs
  const origin = req.headers.get('origin') || (new URL(req.url)).origin || 'https://example.com';

  // Try to create Stripe Checkout Session (if key + estimate present)
  let stripeCheckoutUrl = null;
  if (stripeKey && deposit) {
    try{
      const form = new URLSearchParams({
        'line_items[0][price_data][currency]': 'eur',
        'line_items[0][price_data][product_data][name]': `Villa Lia — ${depositPercent}% polog (${startDate} → ${endDate}, ${nights||'?'} noči)`,
        'line_items[0][price_data][unit_amount]': String(deposit * 100), // cents
        'line_items[0][quantity]': '1',
        mode: 'payment',
        success_url: `${origin}/thanks.html?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/?cancel=1`,
        metadata: JSON.stringify({ startDate, endDate, nights, email, phone, guests })
      });
      const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${stripeKey}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form
      });
      if(r.ok){
        const j = await r.json();
        stripeCheckoutUrl = j.url || null;
      }
    }catch(e){ /* ignore */ }
  }

  const msg = `PRIVAT povpraševanje — Villa Lia
Ime: ${name}
E-pošta: ${email}
Telefon: ${phone}
Gosti: ${guests||'-'}
Termin: ${startDate} → ${endDate} (${nights||'?'} noči)
Ocena cene: ${estimateTotal ? '€'+estimateTotal : '-'}
Predlagan polog ${depositPercent}%: ${deposit ? '€'+deposit : '-'}
Povezava za polog (Stripe): ${stripeCheckoutUrl || '-'}
Opombe: ${notes||'-'}
`;

  // Twilio SMS to host
  let smsSent = false;
  if(accSid && auth && hostPhone && fromSms){
    const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${accSid}/Messages.json`;
    const form = new URLSearchParams({ To: hostPhone, From: fromSms, Body: msg });
    const authHeader = 'Basic ' + Buffer.from(`${accSid}:${auth}`).toString('base64');
    try{
      const r = await fetch(twilioUrl, { method:'POST', headers:{ 'Authorization': authHeader, 'Content-Type':'application/x-www-form-urlencoded' }, body: form });
      if(r.ok) smsSent = true;
    }catch(e){}
  }


  // SendGrid email(s)
  let emailSent = false;
  if(sendgridKey){
    const sgUrl = 'https://api.sendgrid.com/v3/mail/send';
    // Email to HOST
    const hostPayload = {
      personalizations: [{ to: [{ email: hostEmail }], subject: 'Villa Lia — novo PRIVAT povpraševanje' }],
      from: { email: fromEmail, name: 'Villa Lia' },
      content: [{ type: 'text/plain', value: msg }]
    };
    // Email to GUEST (confirmation)
    const guestText = `Spoštovani ${name},\nHvala za vaše povpraševanje za termin ${startDate} → ${endDate} (${nights||'?'} noči) za ${guests||'?'} goste v hiši Villa Lia v Kopru.\nKmalu vas kontaktiramo po e‑pošti.\n\nPovzetek:\n` + msg;
    const guestPayload = {
      personalizations: [{ to: [{ email }], subject: 'Villa Lia — prejeli smo vaše povpraševanje' }],
      from: { email: fromEmail, name: 'Villa Lia' },
      content: [{ type: 'text/plain', value: guestText }]
    };
    try{
      const r1 = await fetch(sgUrl, { method:'POST', headers:{ 'Authorization': `Bearer ${sendgridKey}`, 'Content-Type':'application/json' }, body: JSON.stringify(hostPayload) });
      const r2 = await fetch(sgUrl, { method:'POST', headers:{ 'Authorization': `Bearer ${sendgridKey}`, 'Content-Type':'application/json' }, body: JSON.stringify(guestPayload) });
      if(r1.status === 202 && r2.status === 202) emailSent = true;
    }catch(e){}
  }
  }

  return new Response(JSON.stringify({ ok:true, smsSent, emailSent, stripeCheckoutUrl, deposit, depositPercent }), {
    headers: { 'content-type': 'application/json' }
  });
};