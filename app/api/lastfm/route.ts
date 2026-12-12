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
  const spotifyClientId = process.env.SPOTIFY_CLIENT_ID;
  const spotifyClientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  const spotifyRefreshToken = process.env.SPOTIFY_REFRESH_TOKEN;

  // 1. Prefer Spotify Web API (works for both Now Playing and Recently Played without Last.fm Pro)
  if (spotifyClientId && spotifyClientSecret && spotifyRefreshToken) {
    try {
      const basic = Buffer.from(`${spotifyClientId}:${spotifyClientSecret}`).toString('base64');
      const tokenRes = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basic}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: spotifyRefreshToken,
        }),
        cache: 'no-store',
      });

      if (tokenRes.ok) {
        const { access_token } = await tokenRes.json();
        if (access_token) {
          const authHeader = { Authorization: `Bearer ${access_token}` };

          const nowRes = await fetch('https://api.spotify.com/v1/me/player/currently-playing', {
            headers: authHeader,
            cache: 'no-store',
          });

          if (nowRes.status === 200) {
            const nowJson = await nowRes.json();
            if (nowJson?.is_playing && nowJson?.item) {
              const item = nowJson.item;
              const art = item.album?.images?.[0]?.url || '';
              const artists = Array.isArray(item.artists)
                ? item.artists.map((a: { name?: string }) => a.name).filter(Boolean).join(', ')
                : 'Unknown Artist';

              return NextResponse.json({
                username,
                recenttracks: {
                  track: [
                    {
                      name: item.name || 'Unknown Track',
                      artist: { '#text': artists || 'Unknown Artist' },
                      album: { '#text': item.album?.name || '' },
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

          const recentRes = await fetch(
            'https://api.spotify.com/v1/me/player/recently-played?limit=1',
            {
              headers: authHeader,
              cache: 'no-store',
            }
          );

          if (recentRes.ok) {
            const recentJson = await recentRes.json();
            const recentItem = recentJson?.items?.[0];
            const track = recentItem?.track;
            if (track) {
              const art = track.album?.images?.[0]?.url || '';
              const artists = Array.isArray(track.artists)
                ? track.artists.map((a: { name?: string }) => a.name).filter(Boolean).join(', ')
                : 'Unknown Artist';
              const playedAtMs = recentItem.played_at ? Date.parse(recentItem.played_at) : NaN;
              const uts = Number.isFinite(playedAtMs) ? String(Math.floor(playedAtMs / 1000)) : undefined;

              return NextResponse.json({
                username,
                recenttracks: {
                  track: [
                    {
                      name: track.name || 'Unknown Track',
                      artist: { '#text': artists || 'Unknown Artist' },
                      album: { '#text': track.album?.name || '' },
                      image: [
                        { '#text': art },
                        { '#text': art },
                        { '#text': art },
                        { '#text': art },
                      ],
                      ...(uts ? { date: { uts } } : {}),
                      '@attr': { nowplaying: 'false' },
                    },
                  ],
                },
              });
            }
          }
        }
      }
    } catch {
      // Fall through to Lanyard / Last.fm / fallback
    }
  }

  // 2. Fallback to live Spotify presence from Lanyard (works without Last.fm Pro)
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
