// Shared Square settings, read from Vercel environment variables.
// Required: SQUARE_ACCESS_TOKEN, SQUARE_LOCATION_ID
// Optional: SQUARE_ENV=sandbox, SQUARE_VERSION (unset = the Square app's default), SHIPPING_FEE_CENTS, SALES_TAX_PERCENT,
//           TAXABLE_CATEGORIES, SUPPORT_EMAIL (shown to buyers on Square's checkout), SQUARE_WALLETS=off (no Apple/Google Pay)
const clean = v => (v || '').trim().replace(/^["']|["']$/g, '');

function settings() {
  const env = clean(process.env.SQUARE_ENV).toLowerCase() === 'sandbox' ? 'sandbox' : 'production';
  return {
    token: clean(process.env.SQUARE_ACCESS_TOKEN).replace(/^Bearer\s+/i, ''),
    location: clean(process.env.SQUARE_LOCATION_ID),
    env,
    api: env === 'sandbox' ? 'https://connect.squareupsandbox.com' : 'https://connect.squareup.com',
    version: clean(process.env.SQUARE_VERSION),
    supportEmail: clean(process.env.SUPPORT_EMAIL),
    wallets: clean(process.env.SQUARE_WALLETS).toLowerCase() !== 'off',
    shipping: parseInt(clean(process.env.SHIPPING_FEE_CENTS), 10) || 0,
    taxPercent: clean(process.env.SALES_TAX_PERCENT),
    taxable: clean(process.env.TAXABLE_CATEGORIES || 'Decals').split(',').map(s => s.trim()).filter(Boolean),
  };
}

async function square(s, path, init = {}) {
  const r = await fetch(s.api + path, {
    ...init,
    headers: { Authorization: `Bearer ${s.token}`, ...(s.version ? { 'Square-Version': s.version } : {}), 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  const j = await r.json().catch(() => ({}));
  return { status: r.status, ok: r.ok, body: j };
}

module.exports = { settings, square };
