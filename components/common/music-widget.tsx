"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";

type TrackData = {
  name: string;
  artist: string;
  album: string;
  image: string;
  nowPlaying: boolean;
  timestamp?: string;
  username: string;
};

function getTimeAgo(uts?: string) {
  if (!uts) return "";
  const now = Math.floor(Date.now() / 1000);
  const diff = Math.max(0, now - parseInt(uts, 10));
  
  if (diff < 60) return `${diff}s ago`;
  const mins = Math.floor(diff / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

const DEFAULT_USERNAME = "dsuryansh";

async function fetchListenBrainzDirect(username: string): Promise<TrackData | null> {
  const encoded = encodeURIComponent(username);
  const [playingRes, listensRes] = await Promise.allSettled([
    fetch(`https://api.listenbrainz.org/1/user/${encoded}/playing-now`),
    fetch(`https://api.listenbrainz.org/1/user/${encoded}/listens?count=1`),
  ]);

  let listen: any = null;
  let nowPlaying = false;

  if (playingRes.status === "fulfilled" && playingRes.value.ok) {
    const data = await playingRes.value.json();
    const first = data?.payload?.listens?.[0];
    if (first?.track_metadata?.track_name) {
      listen = first;
      nowPlaying = true;
    }
  }

  if (!listen && listensRes.status === "fulfilled" && listensRes.value.ok) {
    const data = await listensRes.value.json();
    const first = data?.payload?.listens?.[0];
    if (first?.track_metadata?.track_name) {
      listen = first;
      nowPlaying = false;
    }
  }

  if (!listen?.track_metadata) return null;
  const meta = listen.track_metadata;
  const mbid = meta.mbid_mapping?.caa_release_mbid;
  return {
    name: meta.track_name || "Unknown Track",
    artist: meta.artist_name || "Unknown Artist",
    album: meta.release_name || "",
    image: mbid ? `https://coverartarchive.org/release/${encodeURIComponent(mbid)}/front-250` : "",
    nowPlaying,
    timestamp: listen.listened_at ? String(listen.listened_at) : undefined,
    username,
  };
}

export default function MusicWidget() {
  const [track, setTrack] = useState<TrackData | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const fetchMusic = async () => {
      if (typeof document !== "undefined" && document.hidden) return;
      try {
        let nextTrack: TrackData | null = null;
        let username = DEFAULT_USERNAME;

        const res = await fetch(`/api/listenbrainz?t=${Date.now()}`, { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          username = data?.username || DEFAULT_USERNAME;
          if (data?.track) {
            nextTrack = {
              name: data.track.name || "Unknown Track",
              artist: data.track.artist || "Unknown Artist",
              album: data.track.album || "",
              image: data.track.image || "",
              nowPlaying: Boolean(data.track.nowPlaying),
              timestamp: data.track.timestamp,
              username,
            };
          }
        }

        if (!nextTrack) {
          nextTrack = await fetchListenBrainzDirect(username);
        }

        if (isMounted) {
          setTrack(nextTrack);
          setLoaded(true);
        }
      } catch (e) {
        console.error("Failed to fetch ListenBrainz data", e);
        if (isMounted) setLoaded(true);
      }
    };

    fetchMusic();
    const interval = setInterval(fetchMusic, 30000); 

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchMusic();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      isMounted = false;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  const username = track?.username || DEFAULT_USERNAME;
  const statusLabel = track
    ? track.nowPlaying
      ? "Now Playing"
      : track.timestamp
        ? `Last Played • ${getTimeAgo(track.timestamp)}`
        : "Last Played"
    : loaded
      ? "ListenBrainz"
      : "Loading";

  return (
    <motion.a 
      href={`https://listenbrainz.org/user/${username}/`}
      target="_blank"
      rel="noopener noreferrer"
      data-track="widget-listenbrainz"
      data-track-label="Widget: ListenBrainz Profile"
      data-track-section="home"
      aria-label={
        track
          ? `ListenBrainz music activity for ${username}: ${track.nowPlaying ? "Now Playing" : "Last Played"} ${track.name} by ${track.artist}`
          : `ListenBrainz profile for ${username}`
      }
      initial={{ opacity: 0, y: 20, scale: 1 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 200, damping: 20 }}
      className="relative flex flex-col origin-bottom cursor-pointer group/widget"
    >
      {/* Hover Tooltip */}
      <div aria-hidden="true" className="absolute -top-10 left-1/2 -translate-x-1/2 opacity-0 pointer-events-none group-hover/widget:opacity-100 group-hover/widget:-translate-y-1 transition-all duration-300 ease-out whitespace-nowrap z-50">
        <div className="bg-[#121614]/95 text-[#a3b3ac] shadow-[inset_0_0_0_1px_#26332a,0_10px_25px_rgba(0,0,0,0.5)] text-xs px-3 py-1.5 rounded-full backdrop-blur-md flex items-center gap-1.5">
          <span>( dsuryansh music activity, also follow me on spotify 🥺 )</span>
        </div>
      </div>

      {/* Main Widget Card */}
      <div 
        className="w-[320px] flex items-center gap-4 bg-[#151a17] shadow-[inset_0_0_0_1px_#26332a,0_25px_50px_-12px_rgba(0,0,0,0.5)] p-3 pr-8 rounded-2xl overflow-hidden [background-clip:padding-box] transition-all duration-300 group-hover/widget:shadow-[inset_0_0_0_1px_rgba(132,184,151,0.4),0_0_30px_rgba(132,184,151,0.15)] group-hover/widget:-translate-y-1"
      >
        <div className="relative w-16 h-16 rounded-xl overflow-hidden flex-shrink-0 bg-neutral-900 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]">
          {track?.image ? (
            <img 
              src={track.image} 
              alt={`${track.name} album art by ${track.artist}`} 
              decoding="async"
              className="w-full h-full object-cover" 
            />
          ) : (
            <div className={`w-full h-full flex items-center justify-center text-white/20 bg-neutral-800 ${!loaded ? "animate-pulse" : ""}`}>
              {loaded && <span className="text-xs">No Art</span>}
            </div>
          )}
        </div>
        
        <div className="flex flex-col justify-center flex-1 min-w-0 overflow-hidden">
          <div className="text-[11px] font-bold tracking-widest text-[#a3b3ac] uppercase mb-1 truncate">
            {statusLabel}
          </div>
          <div className="text-[17px] font-bold text-[#f2f5f4] leading-tight truncate">
            {track ? track.name : loaded ? "Nothing played yet" : "Fetching track..."}
          </div>
          <div className="text-[13px] font-medium text-[#84968e] truncate mt-0.5">
            {track
              ? `${track.artist}${track.album ? ` • ${track.album}` : ""}`
              : loaded
                ? "ListenBrainz"
                : "ListenBrainz"}
          </div>
        </div>
      </div>
    </motion.a>
  );
}
