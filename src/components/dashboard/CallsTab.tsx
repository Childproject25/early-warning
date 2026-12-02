"use client";

import { useEffect, useRef, useState } from "react";
import { Phone, Video, PhoneOff, PhoneIncoming, MapPin } from "lucide-react";
import { api, useApi, timeAgo, beep } from "@/lib/client";
import { iceServers, waitForIce, getMedia, stopStream } from "@/lib/rtc";
import { useI18n } from "@/lib/i18n";
import { Button, Card, Badge, Loading, Empty, cn } from "../ui";
import { useToast } from "../Providers";

interface Call {
  id: number;
  mode: "audio" | "video";
  status: string;
  created_at: string;
  caller_name: string;
  caller_phone: string;
  officer_name: string | null;
  lat: number | null;
  lng: number | null;
}

export function CallsTab() {
  const { t, lang } = useI18n();
  const { show } = useToast();
  const { data, mutate } = useApi<{ calls: Call[] }>("/api/admin/calls", 3000);
  const [active, setActive] = useState<Call | null>(null);
  const pc = useRef<RTCPeerConnection | null>(null);
  const local = useRef<MediaStream | null>(null);
  const remoteEl = useRef<HTMLVideoElement>(null);
  const localEl = useRef<HTMLVideoElement>(null);
  const poll = useRef<ReturnType<typeof setInterval> | null>(null);
  const ringing = (data?.calls ?? []).filter((c) => c.status === "ringing");
  const prevRinging = useRef(0);

  useEffect(() => {
    if (ringing.length > prevRinging.current) beep();
    prevRinging.current = ringing.length;
  }, [ringing.length]);

  function cleanup() {
    if (poll.current) clearInterval(poll.current);
    pc.current?.close();
    pc.current = null;
    stopStream(local.current);
    local.current = null;
    setActive(null);
  }
  useEffect(() => () => cleanup(), []);

  async function answer(c: Call) {
    try {
      const { call } = await api<{ call: { offer: string; status: string } }>(`/api/calls/${c.id}`);
      if (call.status !== "ringing") return show(t("لم تعد المكالمة متاحة"), "error");
      const stream = await getMedia(c.mode === "video");
      local.current = stream;
      setActive(c);
      const peer = new RTCPeerConnection({ iceServers: iceServers() });
      pc.current = peer;
      peer.ontrack = (e) => {
        if (remoteEl.current) remoteEl.current.srcObject = e.streams[0];
      };
      stream.getTracks().forEach((tr) => peer.addTrack(tr, stream));
      await peer.setRemoteDescription(JSON.parse(call.offer));
      await peer.setLocalDescription(await peer.createAnswer());
      await waitForIce(peer);
      await api(`/api/calls/${c.id}`, { method: "PATCH", body: { action: "answer", answer: JSON.stringify(peer.localDescription) } });
      if (localEl.current) localEl.current.srcObject = stream;
      poll.current = setInterval(async () => {
        const r = await api<{ call: { status: string } }>(`/api/calls/${c.id}`).catch(() => null);
        if (r && r.call.status !== "active") {
          show(t("انتهت المكالمة"), "info");
          cleanup();
          mutate();
        }
      }, 2000);
      mutate();
    } catch (e) {
      cleanup();
      show((e as Error).name === "NotAllowedError" ? t("يلزم السماح باستخدام الميكروفون/الكاميرا") : (e as Error).message, "error");
    }
  }

  async function hangup() {
    if (active) await api(`/api/calls/${active.id}`, { method: "PATCH", body: { action: "end" } }).catch(() => {});
    cleanup();
    mutate();
  }

  return (
    <div className="space-y-4">
      {active && (
        <Card className="overflow-hidden border-primary">
          <div className={cn("relative bg-black", active.mode === "video" ? "aspect-video" : "h-0")}>
            <video ref={remoteEl} autoPlay playsInline className="h-full w-full object-contain" />
            {active.mode === "video" && <video ref={localEl} autoPlay playsInline muted className="absolute bottom-3 end-3 h-28 w-20 rounded border-2 border-white object-cover" />}
          </div>
          <div className="flex items-center justify-between p-4">
            <div>
              <p className="font-bold">{active.caller_name}</p>
              <p className="text-sm text-muted-foreground" dir="ltr">
                {active.caller_phone}
              </p>
            </div>
            <Button variant="destructive" onClick={hangup}>
              <PhoneOff className="h-4 w-4" />
              {t("إنهاء المكالمة")}
            </Button>
          </div>
        </Card>
      )}
      {!data ? (
        <Loading />
      ) : data.calls.length === 0 ? (
        <Empty icon={Phone} text={t("لا توجد مكالمات خلال آخر 24 ساعة")} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {data.calls.map((c) => (
            <Card key={c.id} className={cn("p-4", c.status === "ringing" && "animate-pulse border-destructive")}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="flex items-center gap-2 font-bold">
                    {c.status === "ringing" ? <PhoneIncoming className="h-4 w-4 text-destructive" /> : c.mode === "video" ? <Video className="h-4 w-4" /> : <Phone className="h-4 w-4" />}
                    {c.caller_name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t(c.mode === "video" ? "مكالمة فيديو" : "مكالمة صوتية")} · {timeAgo(c.created_at, lang)}
                    {c.officer_name ? ` · ${c.officer_name}` : ""}
                  </p>
                </div>
                <Badge variant={c.status === "ringing" ? "destructive" : c.status === "active" ? "success" : "outline"}>
                  {t({ ringing: "واردة", active: "جارية", ended: "منتهية", missed: "فائتة", cancelled: "ملغاة" }[c.status] ?? c.status)}
                </Badge>
              </div>
              <div className="mt-3 flex gap-2">
                {c.status === "ringing" && !active && (
                  <Button size="sm" onClick={() => answer(c)}>
                    <Phone className="h-4 w-4" />
                    {t("رد")}
                  </Button>
                )}
                {c.lat != null && (
                  <a href={`https://www.google.com/maps?q=${c.lat},${c.lng}`} target="_blank" rel="noreferrer">
                    <Button size="sm" variant="outline">
                      <MapPin className="h-4 w-4" />
                      {t("موقع المتصل")}
                    </Button>
                  </a>
                )}
                <a href={`tel:${c.caller_phone}`}>
                  <Button size="sm" variant="ghost">
                    {t("اتصال هاتفي")}
                  </Button>
                </a>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
