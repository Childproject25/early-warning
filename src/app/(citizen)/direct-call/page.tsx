"use client";

import { useEffect, useRef, useState } from "react";
import { PhoneCall, Phone, Video, PhoneOff, Mic, MicOff } from "lucide-react";
import { api, getPosition } from "@/lib/client";
import { iceServers, waitForIce, getMedia, stopStream } from "@/lib/rtc";
import { useI18n } from "@/lib/i18n";
import { Button, Card, PageHeader, cn } from "@/components/ui";
import { useToast } from "@/components/Providers";

type State = "idle" | "connecting" | "ringing" | "active" | "ended";

export default function DirectCallPage() {
  const { t } = useI18n();
  const { show } = useToast();
  const [state, setState] = useState<State>("idle");
  const [mode, setMode] = useState<"audio" | "video">("audio");
  const [muted, setMuted] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [endReason, setEndReason] = useState("");
  const pc = useRef<RTCPeerConnection | null>(null);
  const local = useRef<MediaStream | null>(null);
  const callId = useRef<number | null>(null);
  const poll = useRef<ReturnType<typeof setInterval> | null>(null);
  const remoteEl = useRef<HTMLVideoElement>(null);
  const localEl = useRef<HTMLVideoElement>(null);

  function cleanup() {
    if (poll.current) clearInterval(poll.current);
    poll.current = null;
    pc.current?.close();
    pc.current = null;
    stopStream(local.current);
    local.current = null;
  }
  useEffect(() => () => {
    if (callId.current && poll.current) api(`/api/calls/${callId.current}`, { method: "PATCH", body: { action: "end" } }).catch(() => {});
    cleanup();
  }, []);
  useEffect(() => {
    if (state !== "active") return;
    const iv = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(iv);
  }, [state]);

  function finish(reason: string) {
    cleanup();
    setEndReason(reason);
    setState("ended");
  }

  async function start(m: "audio" | "video") {
    setMode(m);
    setState("connecting");
    setSeconds(0);
    try {
      const stream = await getMedia(m === "video");
      local.current = stream;
      if (localEl.current) localEl.current.srcObject = stream;
      const peer = new RTCPeerConnection({ iceServers: iceServers() });
      pc.current = peer;
      stream.getTracks().forEach((tr) => peer.addTrack(tr, stream));
      peer.ontrack = (e) => {
        if (remoteEl.current) remoteEl.current.srcObject = e.streams[0];
      };
      peer.onconnectionstatechange = () => {
        if (peer.connectionState === "failed") finish(t("تعذر إنشاء اتصال مباشر من شبكتك. استخدم الاتصال الهاتفي بـ 911."));
      };
      await peer.setLocalDescription(await peer.createOffer());
      await waitForIce(peer);
      const pos = await getPosition(3000);
      const { id } = await api<{ id: number }>("/api/calls", {
        body: { mode: m, offer: JSON.stringify(peer.localDescription), lat: pos.fallback ? null : pos.lat, lng: pos.fallback ? null : pos.lng },
      });
      callId.current = id;
      setState("ringing");
      poll.current = setInterval(async () => {
        try {
          const { call } = await api<{ call: { status: string; answer: string | null } }>(`/api/calls/${id}`);
          if (call.status === "active" && call.answer && peer.signalingState === "have-local-offer") {
            await peer.setRemoteDescription(JSON.parse(call.answer));
            setState("active");
          } else if (call.status === "missed") finish(t("لم يتم الرد. حاول مرة أخرى أو اتصل بـ 911."));
          else if (call.status === "ended" || call.status === "cancelled") finish(t("انتهت المكالمة"));
        } catch {}
      }, 1500);
    } catch (e) {
      cleanup();
      setState("idle");
      const name = (e as Error).name;
      show(name === "NotAllowedError" ? t("يلزم السماح باستخدام الميكروفون/الكاميرا") : (e as Error).message, "error");
    }
  }

  async function hangup() {
    if (callId.current) await api(`/api/calls/${callId.current}`, { method: "PATCH", body: { action: "end" } }).catch(() => {});
    finish(t("انتهت المكالمة"));
  }

  const mmss = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  const inCall = state === "connecting" || state === "ringing" || state === "active";

  return (
    <div>
      <PageHeader icon={PhoneCall} title={t("الاتصال المباشر")} subtitle={t("تواصل مباشرة مع الجهات الأمنية عبر المكالمة الهاتفية أو الفيديو")} />
      <div className="mx-auto mt-6 max-w-lg space-y-4 px-4">
        <Card className={cn("overflow-hidden p-0", !inCall && "hidden")}>
          <div className={cn("relative bg-black", mode === "video" ? "aspect-[3/4]" : "h-0")}>
            <video ref={remoteEl} autoPlay playsInline className="h-full w-full object-cover" />
            {mode === "video" && <video ref={localEl} autoPlay playsInline muted className="absolute bottom-3 end-3 h-32 w-24 rounded-lg border-2 border-white object-cover" />}
          </div>
          <div className="p-6 text-center">
            <div className={cn("mx-auto mb-3 flex h-20 w-20 items-center justify-center rounded-full bg-primary/10", state !== "active" && "animate-pulse")}>
              {mode === "video" ? <Video className="h-10 w-10 text-primary" /> : <Phone className="h-10 w-10 text-primary" />}
            </div>
            <p className="text-lg font-bold">
              {state === "connecting" ? t("جاري تجهيز الاتصال…") : state === "ringing" ? t("جاري الاتصال بالجهة الأمنية…") : t("متصل")}
            </p>
            {state === "active" && <p className="mt-1 font-mono text-muted-foreground">{mmss}</p>}
            <div className="mt-5 flex justify-center gap-3">
              <Button
                variant="outline"
                size="icon"
                className="h-14 w-14 rounded-full"
                aria-label={t("كتم")}
                onClick={() => {
                  local.current?.getAudioTracks().forEach((tr) => (tr.enabled = muted));
                  setMuted(!muted);
                }}
              >
                {muted ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
              </Button>
              <Button variant="destructive" size="icon" className="h-14 w-14 rounded-full" onClick={hangup} aria-label={t("إنهاء المكالمة")}>
                <PhoneOff className="h-6 w-6" />
              </Button>
            </div>
          </div>
        </Card>

        {state === "ended" && (
          <Card className="p-4 text-center">
            <p className="font-semibold">{endReason}</p>
            <Button variant="link" onClick={() => setState("idle")}>
              {t("رجوع")}
            </Button>
          </Card>
        )}

        {!inCall && (
          <>
            {(
              [
                ["audio", Phone, "مكالمة صوتية", "اتصل بالجهات الأمنية عبر مكالمة صوتية فورية", "بدء مكالمة صوتية"],
                ["video", Video, "مكالمة فيديو", "تواصل مع رجل الأمن عبر مكالمة فيديو مباشرة", "بدء مكالمة فيديو"],
              ] as const
            ).map(([m, Icon, title, d, cta]) => (
              <Card key={m} className="p-6 text-center">
                <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-primary/10">
                  <Icon className="h-10 w-10 text-primary" />
                </div>
                <h2 className="mb-2 text-xl font-bold">{t(title)}</h2>
                <p className="mb-4 text-sm text-muted-foreground">{t(d)}</p>
                <Button className="w-full" size="lg" onClick={() => start(m)}>
                  <Icon className="h-5 w-5" />
                  {t(cta)}
                </Button>
              </Card>
            ))}
            <a href="tel:911" className="block">
              <Button variant="destructive" size="lg" className="w-full">
                <Phone className="h-5 w-5" />
                {t("اتصال هاتفي بالطوارئ 911")}
              </Button>
            </a>
            <Card className="bg-muted/50 p-4">
              <p className="text-center text-sm text-muted-foreground">💡 {t("الاتصال المباشر متاح على مدار الساعة للحالات العاجلة")}</p>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
