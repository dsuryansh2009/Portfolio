import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const LISTENBRAINZ_API = 'https://api.listenbrainz.org/1';
const LISTENBRAINZ_HEADERS = {
  'User-Agent': 'dsuryansh-portfolio/1.0 (https://dsuryansh.com)',
  Accept: 'application/json',
};

type ListenBrainzListen = {
  listened_at?: number;
  playing_now?: boolean;
  track_metadata?: {
    track_name?: string;
    artist_name?: string;
    release_name?: string;
    additional_info?: {
      spotify_id?: string;
      origin_url?: string;
    };
    mbid_mapping?: {
      caa_release_mbid?: string;
      caa_id?: number;
    };
  };
};

async function resolveAlbumArt(listen: ListenBrainzListen): Promise<string> {
  const mbid = listen.track_metadata?.mbid_mapping?.caa_release_mbid;
  if (mbid) {
    return `https://coverartarchive.org/release/${encodeURIComponent(mbid)}/front-250`;
  }

  const spotifyUrl =
    listen.track_metadata?.additional_info?.spotify_id ||
    listen.track_metadata?.additional_info?.origin_url;

  if (spotifyUrl && spotifyUrl.includes('open.spotify.com/track/')) {
    try {
      const oembedRes = await fetch(
        `https://open.spotify.com/oembed?url=${encodeURIComponent(spotifyUrl)}`,
        { cache: 'force-cache' }
      );
      if (oembedRes.ok) {
        const oembed = await oembedRes.json();
        if (typeof oembed?.thumbnail_url === 'string') {
          return oembed.thumbnail_url;
        }
      }
    } catch {
      // Ignore oEmbed failures and fall back to no art
    }
  }

  return '';
}

export async function GET() {
  const username = process.env.LISTENBRAINZ_USERNAME || 'dsuryansh';
  const encodedUser = encodeURIComponent(username);

  const [playingNowResult, listensResult] = await Promise.allSettled([
    fetch(`${LISTENBRAINZ_API}/user/${encodedUser}/playing-now`, {
      cache: 'no-store',
      headers: LISTENBRAINZ_HEADERS,
      signal: AbortSignal.timeout(6000),
    }),
    fetch(`${LISTENBRAINZ_API}/user/${encodedUser}/listens?count=1`, {
      cache: 'no-store',
      headers: LISTENBRAINZ_HEADERS,
      signal: AbortSignal.timeout(6000),
    }),
  ]);

  let activeListen: ListenBrainzListen | null = null;
  let isPlayingNow = false;

  if (playingNowResult.status === 'fulfilled' && playingNowResult.value.ok) {
    try {
      const data = await playingNowResult.value.json();
      const first = data?.payload?.listens?.[0];
      if (first?.track_metadata?.track_name) {
        activeListen = first;
        isPlayingNow = true;
      }
    } catch {
      // Fall through to recent listens
    }
  }

  if (!activeListen && listensResult.status === 'fulfilled' && listensResult.value.ok) {
    try {
      const data = await listensResult.value.json();
      const first = data?.payload?.listens?.[0];
      if (first?.track_metadata?.track_name) {
        activeListen = first;
        isPlayingNow = false;
      }
    } catch {
      // No listen available
    }
  }

  if (!activeListen?.track_metadata) {
    return NextResponse.json({ username, track: null });
  }

  const meta = activeListen.track_metadata;
  const image = await resolveAlbumArt(activeListen);

  return NextResponse.json({
    username,
    track: {
      name: meta.track_name || 'Unknown Track',
      artist: meta.artist_name || 'Unknown Artist',
      album: meta.release_name || '',
      image,
      nowPlaying: isPlayingNow,
      timestamp: activeListen.listened_at ? String(activeListen.listened_at) : undefined,
    },
  });
}
