"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, TileLayer, Marker, Circle, useMap, useMapEvents } from "react-leaflet";
import { useEffect, useMemo } from "react";

export interface MapMarker {
  id: string | number;
  lat: number;
  lng: number;
  color: string;
  pulse?: boolean;
  radiusKm?: number;
  title?: string;
}

export interface MapProps {
  center: { lat: number; lng: number };
  zoom?: number;
  markers?: MapMarker[];
  user?: { lat: number; lng: number } | null;
  selectedId?: string | number | null;
  onSelect?: (id: string | number) => void;
  onPick?: (lat: number, lng: number) => void;
  picked?: { lat: number; lng: number } | null;
  pickRadiusKm?: number;
  className?: string;
}

const dot = (color: string, pulse?: boolean, size = 18) =>
  L.divIcon({
    className: "",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<span class="${pulse ? "ew-pulse" : ""}" style="position:relative;display:block;width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:3px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.45)"></span>`,
  });

const pin = L.divIcon({
  className: "",
  iconSize: [30, 40],
  iconAnchor: [15, 38],
  html: `<svg width="30" height="40" viewBox="0 0 30 40"><path d="M15 0C6.7 0 0 6.7 0 15c0 11 15 25 15 25s15-14 15-25C30 6.7 23.3 0 15 0z" fill="#ef4444" stroke="#fff" stroke-width="2"/><circle cx="15" cy="15" r="5.5" fill="#fff"/></svg>`,
});

function Recenter({ center, zoom }: { center: { lat: number; lng: number }; zoom?: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([center.lat, center.lng], zoom ?? map.getZoom(), { animate: true });
  }, [center.lat, center.lng, zoom, map]);
  return null;
}

function Picker({ onPick }: { onPick?: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPick?.(e.latlng.lat, e.latlng.lng) });
  return null;
}

export default function LeafletMap({ center, zoom = 12, markers = [], user, selectedId, onSelect, onPick, picked, pickRadiusKm, className }: MapProps) {
  const userIcon = useMemo(() => dot("#3b82f6", false, 16), []);
  const selected = markers.find((m) => m.id === selectedId);
  return (
    <MapContainer
      center={[center.lat, center.lng]}
      zoom={zoom}
      className={className ?? "h-full w-full"}
      zoomControl={false}
      attributionControl
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      <Recenter center={center} zoom={zoom} />
      <Picker onPick={onPick} />
      {markers.map((m) => (
        <Marker
          key={m.id}
          position={[m.lat, m.lng]}
          icon={dot(m.color, m.pulse, m.id === selectedId ? 24 : 18)}
          title={m.title}
          eventHandlers={{ click: () => onSelect?.(m.id) }}
        />
      ))}
      {selected?.radiusKm && (
        <Circle center={[selected.lat, selected.lng]} radius={selected.radiusKm * 1000} pathOptions={{ color: selected.color, weight: 1.5, fillOpacity: 0.1 }} />
      )}
      {user && <Marker position={[user.lat, user.lng]} icon={userIcon} title="موقعي" />}
      {picked && <Marker position={[picked.lat, picked.lng]} icon={pin} />}
      {picked && pickRadiusKm && (
        <Circle center={[picked.lat, picked.lng]} radius={pickRadiusKm * 1000} pathOptions={{ color: "#ef4444", weight: 1.5, fillOpacity: 0.08 }} />
      )}
    </MapContainer>
  );
}
