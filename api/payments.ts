/**
 * Learnly Payments API (Fapshi — Cameroon MTN MoMo & Orange Money).
 *
 * Set these two server-side env vars in Vercel to go live:
 *   FAPSHI_API_USER=...
 *   FAPSHI_API_KEY=...
 * Optional:
 *   FAPSHI_BASE_URL=https://live.fapshi.com   (defaults to https://live.fapshi.com)
 *
 * Routes:
 *   POST /api/payments?route=initiate   { itemId, itemName, amountXaf, coins, userId, email, redirectUrl }
 *   GET  /api/payments?route=status&transId=...
 */

const ALLOWED_ITEMS: Record<string, { amountXaf: number; coins: number; planTier?: string; label: string }> = {
  mini_35: { amountXaf: 500, coins: 35, label: 'Mini Refill (35 Coins)' },
  quick_115: { amountXaf: 1500, coins: 115, label: 'Quick Refill (115 Coins)' },
  exam_280: { amountXaf: 3500, coins: 280, label: 'Exam Refill (280 Coins)' },
  scholar: { amountXaf: 2000, coins: 300, planTier: 'scholar', label: 'Scholar Plus (250 + 50 Bonus Coins/mo)' },
  pro: { amountXaf: 4500, coins: 800, planTier: 'pro', label: 'Exam Pro (600 + 200 VIP Bonus Coins/mo)' },
  group_pass: { amountXaf: 8500, coins: 1600, planTier: 'group_pass', label: 'Group / Class Pass (1,200 + 400 Bonus Coins/mo)' },
};

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  const route = String(req.query.route ?? '');
  const apiUser = (process.env.FAPSHI_API_USER || '').trim();
  const apiKey = (process.env.FAPSHI_API_KEY || '').trim();
  const baseUrl = (process.env.FAPSHI_BASE_URL || 'https://live.fapshi.com').replace(/\/+$/, '');
  const isLiveConfigured = Boolean(apiUser && apiKey);

  if (route === 'config') {
    res.status(200).json({
      gateway: isLiveConfigured ? 'fapshi' : 'sandbox',
      methods: ['MTN MoMo', 'Orange Money'],
      currency: 'XAF',
    });
    return;
  }

  if (route === 'initiate' && req.method === 'POST') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const itemId = String(body.itemId ?? '');
    const item = ALLOWED_ITEMS[itemId];
    if (!item) {
      res.status(400).json({ error: 'Unknown plan or coin pack.' });
      return;
    }

    if (!isLiveConfigured) {
      res.status(200).json({
        mode: 'sandbox',
        transId: `sbx-${Date.now()}`,
        itemId,
        coins: item.coins,
        planTier: item.planTier ?? null,
        amountXaf: item.amountXaf,
        message: 'Fapshi keys not configured yet — completed in Sandbox preview mode.',
      });
      return;
    }

    try {
      const fapshiRes = await fetch(`${baseUrl}/initiate-pay`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apiuser: apiUser,
          apikey: apiKey,
        },
        body: JSON.stringify({
          amount: item.amountXaf,
          email: body.email || undefined,
          userId: String(body.userId || 'student'),
          externalId: `${itemId}:${Date.now()}`,
          redirectUrl: body.redirectUrl || 'https://learny-nu.vercel.app/wallet',
          message: `Learnly — ${item.label}`,
        }),
      });
      const data = await fapshiRes.json();
      if (!fapshiRes.ok || !data?.link) {
        res.status(502).json({ error: data?.message || 'Payment gateway could not initiate checkout.' });
        return;
      }
      res.status(200).json({
        mode: 'live',
        link: data.link,
        transId: data.transId,
        itemId,
        coins: item.coins,
        planTier: item.planTier ?? null,
        amountXaf: item.amountXaf,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Payment initialization failed.' });
    }
    return;
  }

  if (route === 'status' && req.method === 'GET') {
    const transId = String(req.query.transId ?? '').trim();
    if (!transId) {
      res.status(400).json({ error: 'Missing transId.' });
      return;
    }
    if (!isLiveConfigured || transId.startsWith('sbx-')) {
      res.status(200).json({ status: 'SUCCESSFUL', mode: 'sandbox' });
      return;
    }
    try {
      const statusRes = await fetch(`${baseUrl}/payment-status/${encodeURIComponent(transId)}`, {
        headers: { apiuser: apiUser, apikey: apiKey },
      });
      const data = await statusRes.json();
      res.status(200).json({
        status: data?.status || 'PENDING',
        amount: data?.amount,
        medium: data?.medium,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to verify payment.' });
    }
    return;
  }

  res.status(404).json({ error: 'Unknown payment route.' });
}
