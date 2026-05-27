export default async function handler(req, res) {
  const { address } = req.query;
  if (!address) return res.status(400).json({ image: null, holders: 0 });

  // Multiple endpoints to try in order
  const endpoints = [
    `https://client-api-2-74b1891ee9f9.herokuapp.com/coins/${address}`,
    `https://frontend-api-2.pump.fun/coins/${address}`,
    `https://frontend-api.pump.fun/coins/${address}`,
    `https://pump.fun/api/coins/${address}`,
  ];

  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    'Accept': 'application/json',
    'Origin': 'https://pump.fun',
    'Referer': 'https://pump.fun/',
  };

  for (const url of endpoints) {
    try {
      const response = await fetch(url, { headers });
      if (!response.ok) continue;

      const data = await response.json();
      if (!data || typeof data !== 'object') continue;

      // Handle various field name variations across API versions
      const image =
        data.image_uri ||
        data.imageUri ||
        data.image ||
        data.metadata?.image ||
        null;

      const holders =
        data.holder_count ||
        data.holderCount ||
        data.holders ||
        data.total_holders ||
        0;

      // If we got at least an image or holders, return it
      if (image || holders) {
        res.setHeader('Cache-Control', 's-maxage=180, stale-while-revalidate=60');
        return res.status(200).json({ image, holders });
      }
    } catch {
      // Try next endpoint
      continue;
    }
  }

  // All endpoints failed — try fetching metadata URI from the pump.fun page
  // as a last resort via their IPFS metadata
  try {
    const metaRes = await fetch(
      `https://pump.fun/coin/${address}`,
      {
        headers: {
          'User-Agent': headers['User-Agent'],
          'Accept': 'text/html',
        },
      }
    );
    if (metaRes.ok) {
      const html = await metaRes.text();
      // Extract og:image from meta tags
      const ogImageMatch = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i)
        || html.match(/<meta[^>]+content="([^"]+)"[^>]+property="og:image"/i);
      if (ogImageMatch?.[1]) {
        res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate');
        return res.status(200).json({ image: ogImageMatch[1], holders: 0 });
      }
    }
  } catch {
    // Give up
  }

  return res.status(200).json({ image: null, holders: 0 });
}
