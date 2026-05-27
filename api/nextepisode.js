// Fetches the next unaired episode of Love Island UK from TVMaze
// TVMaze show ID 1239 = Love Island (UK)
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=1800');

  try {
    const response = await fetch('https://api.tvmaze.com/shows/1239?embed=nextepisode', {
      headers: { 'Accept': 'application/json', 'User-Agent': 'LoveIslandCoins/1.0' },
    });

    if (!response.ok) throw new Error(`TVMaze ${response.status}`);
    const data = await response.json();

    const next = data?._embedded?.nextepisode;

    if (next?.airstamp) {
      return res.status(200).json({
        airdate: next.airstamp,           // ISO 8601 with timezone e.g. "2026-06-01T21:00:00+01:00"
        season: next.season,
        episode: next.number,
        name: next.name || null,
        found: true,
      });
    }

    // No next episode scheduled yet — try fetching all episodes and find first future one
    const epRes = await fetch('https://api.tvmaze.com/shows/1239/episodes', {
      headers: { 'Accept': 'application/json' },
    });
    if (epRes.ok) {
      const episodes = await epRes.json();
      const now = new Date().toISOString();
      const future = episodes
        .filter(e => e.airstamp && e.airstamp > now)
        .sort((a, b) => a.airstamp.localeCompare(b.airstamp));

      if (future.length > 0) {
        const ep = future[0];
        return res.status(200).json({
          airdate: ep.airstamp,
          season: ep.season,
          episode: ep.number,
          name: ep.name || null,
          found: true,
        });
      }
    }

    // Nothing found — return null so frontend can show a generic message
    return res.status(200).json({ found: false, airdate: null });

  } catch (err) {
    return res.status(200).json({ found: false, airdate: null, error: err.message });
  }
}
