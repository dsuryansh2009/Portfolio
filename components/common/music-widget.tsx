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
  const diff = now - parseInt(uts, 10);
  
  if (diff < 60) return `${diff}s ago`;
  const mins = Math.floor(diff / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

const DEFAULT_TRACK: TrackData = {
  name: "God's Plan",
  artist: "Drake",
  album: "Scorpion",
  image: "https://lastfm-img.freetls.fastly.net/i/u/300x300/ca4c69928d1fbdfff2f29c57541125cc.jpg",
  nowPlaying: true,
  username: "d_suryansh",
};

export default function MusicWidget() {
  const [track, setTrack] = useState<TrackData>(DEFAULT_TRACK);

  useEffect(() => {
    let isMounted = true;
    const fetchMusic = async () => {
      if (typeof document !== "undefined" && document.hidden) return;
      try {
        const res = await fetch(`/api/lastfm?t=${Date.now()}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        const raw = data?.recenttracks?.track;
        const recent = Array.isArray(raw) ? raw[0] : raw;
        
        if (recent && isMounted) {
          const artistText = typeof recent.artist === "object" ? recent.artist["#text"] : String(recent.artist || "");
          const albumText = typeof recent.album === "object" ? recent.album?.["#text"] : String(recent.album || "");
          const images = Array.isArray(recent.image) ? recent.image : [];
          const imgUrl =
            images[3]?.["#text"] ||
            images[2]?.["#text"] ||
            images[1]?.["#text"] ||
            images[0]?.["#text"] ||
            DEFAULT_TRACK.image;

          setTrack({
            name: recent.name || DEFAULT_TRACK.name,
            artist: artistText || DEFAULT_TRACK.artist,
            album: albumText || DEFAULT_TRACK.album,
            image: imgUrl, 
            nowPlaying:
              recent["@attr"]?.nowplaying === "true" ||
              recent["@attr"]?.nowplaying === true,
            timestamp: recent.date?.uts,
            username: data.username || "d_suryansh"
          });
        }
      } catch (e) {
        console.error("Failed to fetch Last.fm data", e);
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

  return (
    <motion.a 
      href={`https://last.fm/user/${track.username}`}
      target="_blank"
      rel="noopener noreferrer"
      data-track="widget-lastfm"
      data-track-label="Widget: Last.fm Profile"
      data-track-section="home"
      aria-label={`Last.fm music activity for ${track.username}: ${track.nowPlaying ? "Now Playing" : "Last Played"} ${track.name} by ${track.artist}`}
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
          {track.image ? (
            <img 
              src={track.image} 
              alt={`${track.name} album art by ${track.artist}`} 
              decoding="async"
              className="w-full h-full object-cover" 
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-white/20 bg-neutral-800">
               <span className="text-xs">No Art</span>
            </div>
          )}
        </div>
        
        <div className="flex flex-col justify-center flex-1 min-w-0 overflow-hidden">
          <div className="text-[11px] font-bold tracking-widest text-[#a3b3ac] uppercase mb-1 truncate">
            {track.nowPlaying ? "Now Playing" : `Last Played • ${getTimeAgo(track.timestamp)}`}
          </div>
          <div className="text-[17px] font-bold text-[#f2f5f4] leading-tight truncate">
            {track.name}
          </div>
          <div className="text-[13px] font-medium text-[#84968e] truncate mt-0.5">
            {track.artist} {track.album ? `• ${track.album}` : ""}
          </div>
        </div>
      </div>
    </motion.a>
  );
}
