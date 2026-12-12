import { NextResponse } from 'next/server';
import { GET as getListenBrainz } from '../listenbrainz/route';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const res = await getListenBrainz();
  const data = await res.json();

  if (!data?.track) {
    return NextResponse.json({
      username: data?.username || 'dsuryansh',
      recenttracks: { track: [] },
    });
  }

  const art = data.track.image || '';
  return NextResponse.json({
    username: data.username,
    recenttracks: {
      track: [
        {
          name: data.track.name,
          artist: { '#text': data.track.artist },
          album: { '#text': data.track.album || '' },
          image: [
            { '#text': art },
            { '#text': art },
            { '#text': art },
            { '#text': art },
          ],
          date: data.track.timestamp ? { uts: data.track.timestamp } : undefined,
          '@attr': { nowplaying: data.track.nowPlaying ? 'true' : 'false' },
        },
      ],
    },
  });
}
