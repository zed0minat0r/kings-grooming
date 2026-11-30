// Open /api/square-status in a browser after adding the Square keys in Vercel.
// It reports whether the shop can reach the owner's Square account. It never shows the token.
const { settings, square } = require('./_square');

const FIX = {
  missing_token: 'Add SQUARE_ACCESS_TOKEN in Vercel > Project > Settings > Environment Variables, then redeploy.',
  missing_location: 'Add SQUARE_LOCATION_ID in Vercel > Project > Settings > Environment Variables, then redeploy.',
  bad_token: 'Square rejected the access token. Copy the Production access token again (or set SQUARE_ENV=sandbox if it is a Sandbox token).',
  wrong_location: 'The token works but that location ID is not on this Square account. Copy the Location ID from Square Developer > Locations.',
  location_inactive: 'That Square location is not active. Pick an active location ID.',
  no_card_processing: 'This location cannot take card payments yet. Finish account activation in the Square Dashboard.',
  not_usd: 'This location does not use US dollars. The shop prices are in USD.',
  square_error: 'Square returned an unexpected error. See details.',
};

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const s = settings();
  const out = (code, extra = {}) => res.status(code === 'ok' ? 200 : 200).json({ ok: code === 'ok', status: code, environment: s.env, ...(FIX[code] ? { fix: FIX[code] } : {}), ...extra });
  if (!s.token) return out('missing_token');
  if (!s.location) return out('missing_location');
  let r;
  try { r = await square(s, `/v2/locations/${encodeURIComponent(s.location)}`); }
  catch (e) { return out('square_error', { detail: String(e).slice(0, 200) }); }
  if (r.status === 401) return out('bad_token');
  if (r.status === 404 || r.status === 400) return out('wrong_location');
  if (!r.ok || !r.body.location) return out('square_error', { detail: JSON.stringify(r.body.errors || r.body).slice(0, 300) });
  const l = r.body.location;
  const info = {
    location: { name: l.name, business_name: l.business_name, status: l.status, currency: l.currency, country: l.country },
    shipping_fee_cents: s.shipping || null,
    sales_tax_percent: s.taxPercent || null,
    taxable_categories: s.taxPercent ? s.taxable : null,
    square_version: s.version || 'account default',
    apple_google_pay: s.wallets,
    support_email: s.supportEmail || null,
  };
  if (l.status !== 'ACTIVE') return out('location_inactive', info);
  if (!(l.capabilities || []).includes('CREDIT_CARD_PROCESSING')) return out('no_card_processing', info);
  if (l.currency && l.currency !== 'USD') return out('not_usd', info);
  return out('ok', info);
};
