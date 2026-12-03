import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const DISCORD_ID = process.env.DISCORD_USER_ID || '973202333381038080';

const FALLBACK_TRACK = {
  username: 'd_suryansh',
  recenttracks: {
    track: [
      {
        name: "God's Plan",
        artist: { '#text': 'Drake' },
        album: { '#text': 'Scorpion' },
        image: [
          { '#text': '' },
          { '#text': '' },
          { '#text': '' },
          {
            '#text':
              'https://lastfm-img.freetls.fastly.net/i/u/300x300/ca4c69928d1fbdfff2f29c57541125cc.jpg',
          },
        ],
        '@attr': { nowplaying: 'false' },
      },
    ],
  },
};

export async function GET() {
  const username = process.env.LASTFM_USERNAME || 'd_suryansh';
  const apiKey = process.env.LASTFM_API_KEY;

  // 1. Prefer live Spotify presence from Lanyard (works without Last.fm Pro)
  try {
    const lanyardRes = await fetch(
      `https://api.lanyard.rest/v1/users/${encodeURIComponent(DISCORD_ID)}`,
      { cache: 'no-store' }
    );
    if (lanyardRes.ok) {
      const lanyardJson = await lanyardRes.json();
      const sp = lanyardJson?.data?.spotify;
      if (lanyardJson?.success && lanyardJson?.data?.listening_to_spotify && sp) {
        const art = sp.album_art_url || '';
        return NextResponse.json({
          username,
          recenttracks: {
            track: [
              {
                name: sp.song || 'Unknown Track',
                artist: { '#text': sp.artist || 'Unknown Artist' },
                album: { '#text': sp.album || '' },
                image: [
                  { '#text': art },
                  { '#text': art },
                  { '#text': art },
                  { '#text': art },
                ],
                '@attr': { nowplaying: 'true' },
              },
            ],
          },
        });
      }
    }
  } catch {
    // Fall through to Last.fm / fallback
  }

  // 2. Try Last.fm recent tracks when API key is configured
  if (username && apiKey) {
    try {
      const res = await fetch(
        `https://ws.audioscrobbler.com/2.0/?method=user.getrecenttracks&user=${encodeURIComponent(username)}&api_key=${encodeURIComponent(apiKey)}&format=json&limit=1`,
        { cache: 'no-store' }
      );
      if (res.ok) {
        const data = await res.json();
        if (data?.recenttracks?.track) {
          return NextResponse.json({ ...data, username });
        }
      }
    } catch {
      // Fall through to fallback
    }
  }

  return NextResponse.json({ ...FALLBACK_TRACK, username });
}
