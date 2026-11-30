// Creates a Square hosted checkout for the shop bag and returns its URL.
// Prices are looked up here from shop/catalog.json, never trusted from the browser.
// Setup: see SQUARE_SETUP.md. Check the connection at /api/square-status.
const crypto = require('crypto');
const CATALOG = require('../shop/catalog.json');
const { settings, square } = require('./_square');
const BY = Object.fromEntries(CATALOG.map(p => [p.h, p]));

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'method' }); }
  // only this site's own pages may open a checkout (stops other websites from filling the Square order list with junk)
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
  const from = String(req.headers.origin || '').toLowerCase().replace(/^https?:\/\//, '');
  if (from && from !== host) return res.status(403).json({ error: 'origin' });
  const s = settings();
  if (!s.token || !s.location) return res.status(503).json({ error: 'not_connected' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  const items = body && Array.isArray(body.items) ? body.items.slice(0, 40) : [];
  const taxOn = parseFloat(s.taxPercent) > 0;
  const lines = [];
  for (const it of items) {
    const p = BY[it && it.h];
    if (!p || !Array.isArray(it.sel)) continue;
    const key = it.sel.join('-');
    if (!p.ok.includes(key)) continue;
    const qty = Math.max(1, Math.min(20, parseInt(it.q, 10) || 1));
    const variation = p.opts.map((o, i) => (o.v.length > 1 ? o.v[it.sel[i]].n : null)).filter(Boolean).join(' / ');
    lines.push({
      name: p.n.slice(0, 512),
      ...(variation ? { variation_name: variation.slice(0, 400) } : {}),
      quantity: String(qty),
      base_price_money: { amount: p.vp[key] || p.base, currency: 'USD' },
      ...(taxOn && s.taxable.includes(p.c) ? { applied_taxes: [{ tax_uid: 'sales-tax' }] } : {}),
    });
  }
  if (!lines.length) return res.status(400).json({ error: 'empty' });

  const origin = `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
  const ref = 'WEB-' + crypto.randomBytes(4).toString('hex').toUpperCase();
  const order = {
    location_id: s.location,
    reference_id: ref,
    line_items: lines,
    ...(taxOn && lines.some(l => l.applied_taxes)
      ? { taxes: [{ uid: 'sales-tax', name: 'Sales tax', percentage: String(s.taxPercent), scope: 'LINE_ITEM' }] } : {}),
  };
  const key = crypto.randomUUID();
  const link = wallets => square(s, '/v2/online-checkout/payment-links', {
    method: 'POST',
    body: JSON.stringify({
      idempotency_key: key + (wallets ? '' : '-b'),
      order,
      checkout_options: {
        ask_for_shipping_address: true,
        redirect_url: `${origin}/shop?order=thanks`,
        ...(s.supportEmail ? { merchant_support_email: s.supportEmail } : {}),
        ...(wallets ? { accepted_payment_methods: { apple_pay: true, google_pay: true } } : {}),
        ...(s.shipping > 0 ? { shipping_fee: { name: 'Shipping', charge: { amount: s.shipping, currency: 'USD' } } } : {}),
      },
    }),
  });
  let r;
  try {
    r = await link(s.wallets);
    // if this Square account cannot offer Apple Pay / Google Pay, open the plain card checkout instead of failing
    if (s.wallets && !r.ok && r.status >= 400 && r.status < 500 && r.status !== 401 && r.status !== 403) r = await link(false);
  } catch (e) { console.error('square', String(e).slice(0, 300)); return res.status(502).json({ error: 'square' }); }
  if (!r.ok || !r.body.payment_link) {
    console.error('square', r.status, JSON.stringify(r.body.errors || r.body).slice(0, 600));
    return res.status(502).json({ error: 'square' });
  }
  res.status(200).json({ url: r.body.payment_link.url, ref });
};
