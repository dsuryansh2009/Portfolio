"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";

// Replace this with your actual Discord ID
// You can get it by enabling Developer Mode in Discord settings, 
// right-clicking your profile, and selecting "Copy User ID"
// Note: You MUST join the Lanyard Discord server for this to work: https://discord.gg/lanyard
const DISCORD_ID = "973202333381038080"; 

interface LanyardData {
  discord_user: {
    id: string;
    username: string;
    avatar: string | null;
    discriminator?: string;
  };
  discord_status: "online" | "idle" | "dnd" | "offline";
  activities: {
    id: string;
    name: string;
    type: number;
    state?: string;
    details?: string;
    application_id?: string;
    assets?: {
      large_image?: string;
      large_text?: string;
      small_image?: string;
      small_text?: string;
    };
  }[];
}

const DEFAULT_LANYARD: LanyardData = {
  discord_user: {
    id: DISCORD_ID,
    username: "d.suryansh",
    avatar: "f7417a412edd044260aaba0d077a1c2b",
    discriminator: "0",
  },
  discord_status: "online",
  activities: [
    {
      id: "github:1",
      name: "GitHub",
      type: 0,
      state: "Browsing topics",
    },
  ],
};

export default function DiscordWidget() {
  const [lanyard, setLanyard] = useState<LanyardData>(DEFAULT_LANYARD);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    let isMounted = true;
    let heartbeatTimer: NodeJS.Timeout | null = null;
    let pollTimer: NodeJS.Timeout | null = null;
    let ws: WebSocket | null = null;

    // 1. Initial & Polling REST fallback (bulletproof, never throws InvalidStateError)
    const fetchPresence = async () => {
      if (typeof document !== "undefined" && document.hidden) return;
      try {
        const res = await fetch(`https://api.lanyard.rest/v1/users/${DISCORD_ID}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = await res.json();
        if (json.success && json.data && isMounted) {
          setLanyard(json.data);
        }
      } catch (e) {
        // Silently catch network errors
      }
    };

    fetchPresence();
    pollTimer = setInterval(fetchPresence, 20000);

    // 2. Real-time WebSocket with defensive guards against InvalidStateError
    try {
      ws = new WebSocket("wss://api.lanyard.rest/socket");

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          if (message.op === 1) {
            // Hello opcode
            const interval = message.d?.heartbeat_interval || 30000;
            heartbeatTimer = setInterval(() => {
              try {
                if (ws && ws.readyState === WebSocket.OPEN) {
                  ws.send(JSON.stringify({ op: 3 }));
                }
              } catch {}
            }, interval);

            // Subscribe
            if (ws && ws.readyState === WebSocket.OPEN) {
              ws.send(
                JSON.stringify({
                  op: 2,
                  d: { subscribe_to_id: DISCORD_ID },
                })
              );
            }
          } else if (message.op === 0) {
            // Event opcode
            if (message.t === "INIT_STATE" || message.t === "PRESENCE_UPDATE") {
              const userData = (message.d && message.d[DISCORD_ID]) ? message.d[DISCORD_ID] : message.d;
              if (userData && isMounted) {
                setLanyard(userData);
              }
            }
          }
        } catch {}
      };

      ws.onerror = () => {
        // Socket error; fallback polling continues seamlessly
      };

      ws.onclose = () => {
        if (heartbeatTimer) clearInterval(heartbeatTimer);
      };
    } catch {}

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchPresence();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      isMounted = false;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (pollTimer) clearInterval(pollTimer);
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (ws) {
        try {
          ws.onclose = null;
          ws.onerror = null;
          ws.onmessage = null;
          if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
            ws.close();
          }
        } catch {}
      }
    };
  }, []);

  const activities = Array.isArray(lanyard?.activities) ? lanyard.activities : DEFAULT_LANYARD.activities;
  const activity = activities.find(a => a.type !== 2) || activities[0];
  const discordUser = lanyard?.discord_user || DEFAULT_LANYARD.discord_user;

  const getStatusColor = (status: string) => {
    switch (status) {
      case "online": return "bg-[#23a559]";
      case "idle": return "bg-[#f0b132]";
      case "dnd": return "bg-[#f23f42]";
      default: return "bg-[#80848e]";
    }
  };

  return (
    <motion.a 
      href={`https://discord.com/users/${DISCORD_ID}`}
      target="_blank"
      rel="noopener noreferrer"
      data-track="widget-discord"
      data-track-label="Widget: Discord Profile"
      data-track-section="home"
      aria-label={`Discord status for ${discordUser.username}: ${lanyard.discord_status}${activity ? `, ${activity.name}` : ""}`}
      initial={{ opacity: 0, y: 20, scale: 1 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 200, damping: 20, delay: 0.1 }}
      className="relative flex flex-col origin-bottom cursor-pointer group/discord"
    >
      {/* Hover Tooltip */}
      <div aria-hidden="true" className="absolute -top-10 left-1/2 -translate-x-1/2 opacity-0 pointer-events-none group-hover/discord:opacity-100 group-hover/discord:-translate-y-1 transition-all duration-300 ease-out whitespace-nowrap z-50">
        <div className="bg-[#121614]/95 text-[#a3b3ac] shadow-[inset_0_0_0_1px_#26332a,0_10px_25px_rgba(0,0,0,0.5)] text-xs px-3 py-1.5 rounded-full backdrop-blur-md flex items-center gap-1.5">
          <span>( my discord status )</span>
        </div>
      </div>

      {/* Main Widget Card */}
      <div 
        className="w-[320px] flex items-center gap-4 bg-[#151a17] shadow-[inset_0_0_0_1px_#26332a,0_25px_50px_-12px_rgba(0,0,0,0.5)] p-3 pr-8 rounded-2xl overflow-hidden [background-clip:padding-box] transition-all duration-300 group-hover/discord:shadow-[inset_0_0_0_1px_rgba(88,101,242,0.4),0_0_30px_rgba(88,101,242,0.15)] group-hover/discord:-translate-y-1"
      >
        <div className="relative w-16 h-16 flex-shrink-0">
          <div className="w-full h-full rounded-xl overflow-hidden bg-[#2b2d31] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)] flex items-center justify-center">
            {activity?.assets?.large_image ? (
              <img 
                src={
                  activity.assets.large_image.startsWith("spotify:")
                  ? `https://i.scdn.co/image/${activity.assets.large_image.split("spotify:")[1]}`
                  : activity.assets.large_image.startsWith("mp:external") 
                  ? `https://media.discordapp.net/external/${activity.assets.large_image.split("mp:external/")[1]}`
                  : `https://cdn.discordapp.com/app-assets/${activity.application_id}/${activity.assets.large_image}.png`
                } 
                alt={`${activity.name} activity icon`} 
                decoding="async"
                className="w-full h-full object-cover" 
              />
            ) : discordUser.avatar ? (
              <img 
                src={`https://cdn.discordapp.com/avatars/${discordUser.id}/${discordUser.avatar}.png?size=128`}
                alt={`${discordUser.username} Discord avatar`}
                decoding="async"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-white/20 bg-neutral-800">
                 <span className="text-xs">No Img</span>
              </div>
            )}
          </div>
          
          {/* Status Indicator */}
          <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-[#151a17] rounded-full flex items-center justify-center z-10">
            <div className={`w-3 h-3 rounded-full ${getStatusColor(lanyard.discord_status)}`} />
          </div>
        </div>
        
        <div className="flex flex-col justify-center flex-1 min-w-0 overflow-hidden">
          <div className="text-[11px] font-bold tracking-widest text-[#a3b3ac] uppercase mb-1 flex items-center gap-1.5 truncate">
            {activity ? "Doing things" : (
              lanyard.discord_status === "online" ? "Online" :
              lanyard.discord_status === "idle" ? "Idle" :
              lanyard.discord_status === "dnd" ? "Do Not Disturb" : "Offline"
            )}
          </div>
          <div className="text-[17px] font-bold text-[#f2f5f4] leading-tight truncate">
            {activity ? activity.name : discordUser.username}
          </div>
          <div className="text-[13px] font-medium text-[#84968e] truncate mt-0.5">
            {activity 
              ? (activity.details || activity.state || "Active") 
              : (lanyard.discord_status === "offline" ? "Currently away" : "Chilling on Discord")}
          </div>
        </div>
      </div>
    </motion.a>
  );
}
