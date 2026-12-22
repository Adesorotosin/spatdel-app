"use client";

import { useEffect, useRef, useState } from "react";

type LeafletMap = {
  setView: (center: [number, number], zoom: number) => LeafletMap;
  remove: () => void;
  scrollWheelZoom: { disable: () => void };
  zoomIn: () => void;
  zoomOut: () => void;
  addControl: (control: unknown) => void;
};

type LeafletApi = {
  map: (element: HTMLElement, options: Record<string, unknown>) => LeafletMap;
  tileLayer: (url: string, options: Record<string, unknown>) => { addTo: (map: LeafletMap) => void };
  control: {
    scale: (options: Record<string, unknown>) => { addTo: (map: LeafletMap) => void };
  };
};

declare global {
  interface Window {
    L?: LeafletApi;
  }
}

const LEAFLET_CSS = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
const LEAFLET_JS = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";

// Keep exploration within the Lagos metropolitan area while showing both
// Ikotun and Ijegun together in the initial launch-community view.
const LAUNCH_COMMUNITY_CENTER: [number, number] = [6.545, 3.27];
const LAGOS_BOUNDS: [[number, number], [number, number]] = [
  [6.35, 3.05],
  [6.75, 3.55],
];

export default function SpatdelHeroMap() {
  const mapElement = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let map: LeafletMap | null = null;

    const loadMap = async () => {
      try {
        if (!document.querySelector('link[data-spatdel-leaflet="true"]')) {
          const stylesheet = document.createElement("link");
          stylesheet.rel = "stylesheet";
          stylesheet.href = LEAFLET_CSS;
          stylesheet.dataset.spatdelLeaflet = "true";
          document.head.appendChild(stylesheet);
        }

        if (!window.L) {
          await new Promise<void>((resolve, reject) => {
            const existing = document.querySelector<HTMLScriptElement>('script[data-spatdel-leaflet="true"]');
            if (existing) {
              existing.addEventListener("load", () => resolve(), { once: true });
              existing.addEventListener("error", () => reject(new Error("Map library failed to load")), { once: true });
              if (window.L) resolve();
              return;
            }

            const script = document.createElement("script");
            script.src = LEAFLET_JS;
            script.async = true;
            script.dataset.spatdelLeaflet = "true";
            script.onload = () => resolve();
            script.onerror = () => reject(new Error("Map library failed to load"));
            document.body.appendChild(script);
          });
        }

        if (cancelled || !mapElement.current || !window.L) return;

        const L = window.L;
        map = L.map(mapElement.current, {
          center: LAUNCH_COMMUNITY_CENTER,
          zoom: 12,
          minZoom: 11,
          maxZoom: 19,
          maxBounds: LAGOS_BOUNDS,
          maxBoundsViscosity: 1,
          zoomControl: false,
          scrollWheelZoom: false,
          doubleClickZoom: true,
          touchZoom: true,
        });

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
        }).addTo(map);

        L.control.scale({ imperial: false, position: "bottomleft" }).addTo(map);
        mapRef.current = map;
        setMapReady(true);
      } catch (error) {
        console.error("SPATDEL map could not be loaded:", error);
        if (!cancelled) setMapError(true);
      }
    };

    void loadMap();

    return () => {
      cancelled = true;
      map?.remove();
      mapRef.current = null;
    };
  }, []);

  return (
    <div className="relative isolate overflow-hidden rounded-2xl border border-[#102f46]/10 bg-[#e8eee8] shadow-2xl">
      <div className="absolute left-4 top-4 z-[500] flex items-center gap-3 rounded-xl border border-white/80 bg-white/95 px-4 py-3 shadow-lg backdrop-blur">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#e4f5ee] text-[#087b62]">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M3 10.5 12 3l9 7.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M5.5 9.5V21h13V9.5M9 21v-7h6v7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <span>
          <span className="block text-[9px] font-black uppercase tracking-[0.16em] text-[#71808a]">SPATDEL launch community</span>
          <span className="block text-sm font-black text-[#102f46]">Ikotun · Ijegun, Lagos</span>
        </span>
      </div>

      <div ref={mapElement} className="h-[430px] w-full bg-[#e8eee8]" aria-label="Interactive street map focused on Ikotun and Ijegun, Lagos, Nigeria" />
      <div className="absolute right-4 top-4 z-[500] flex flex-col overflow-hidden rounded-lg border border-white/80 bg-white/95 shadow-lg">
        <button type="button" onClick={() => mapRef.current?.zoomIn()} className="flex h-10 w-10 items-center justify-center text-xl font-semibold text-[#102f46] transition hover:bg-[#e4f5ee]" aria-label="Zoom in">+</button>
        <span className="h-px bg-[#102f46]/10" />
        <button type="button" onClick={() => mapRef.current?.zoomOut()} className="flex h-10 w-10 items-center justify-center text-xl font-semibold text-[#102f46] transition hover:bg-[#e4f5ee]" aria-label="Zoom out">−</button>
      </div>

      {!mapReady && !mapError && (
        <div className="absolute inset-0 z-[400] flex items-center justify-center bg-[#e8eee8]/90 text-sm font-bold text-[#102f46]">
          Loading Ikotun–Ijegun street map…
        </div>
      )}

      {mapError && (
        <div className="absolute inset-0 z-[400] flex items-center justify-center bg-[#e8eee8] px-8 text-center">
          <div>
            <p className="text-sm font-black text-[#102f46]">The map couldn’t load</p>
            <p className="mt-2 text-xs leading-5 text-[#63717a]">Please check your internet connection and refresh the page.</p>
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute bottom-4 right-4 z-[500] rounded-lg border border-white/70 bg-[#102f46]/95 px-4 py-3 text-white shadow-xl">
        <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-white/60">SPATDEL launch area</p>
        <p className="mt-1 text-xs font-black">Ikotun · Ijegun · Lagos</p>
      </div>
    </div>
  );
}
