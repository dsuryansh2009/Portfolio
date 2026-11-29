"use client";

import ReactDOM from "react-dom";

export default function PreloadResources() {
  ReactDOM.preconnect("https://res.cloudinary.com", { crossOrigin: "anonymous" });
  ReactDOM.preconnect("https://api.lanyard.rest", { crossOrigin: "anonymous" });
  ReactDOM.prefetchDNS("https://cdn.discordapp.com");
  ReactDOM.prefetchDNS("https://lastfm-img.freetls.fastly.net");
  ReactDOM.prefetchDNS("https://imagedelivery.net");
  ReactDOM.prefetchDNS("https://api.dicebear.com");

  return null;
}
