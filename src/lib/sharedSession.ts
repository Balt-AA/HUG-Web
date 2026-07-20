import type { TrainingSession } from "@/domain/types";
import type { UserProfile } from "@/domain/auth";
import { getSupabaseBrowser } from "./supabase/browser";

const localKey = (code: string) => `web-hug-shared-session:${code.toUpperCase()}`;
const channelName = (code: string) => `web-hug-session:${code.toUpperCase()}`;

export async function fetchSharedSession(code: string): Promise<TrainingSession | undefined> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return undefined;
  const supabase = getSupabaseBrowser();
  if (supabase) {
    const { data, error } = await supabase.from("training_sessions").select("state").eq("team_code", normalized).maybeSingle();
    if (error) throw new Error(error.message);
    return data?.state as TrainingSession | undefined;
  }
  const raw = localStorage.getItem(localKey(normalized));
  return raw ? JSON.parse(raw) as TrainingSession : undefined;
}

export async function saveSharedSession(code: string, session: TrainingSession, userId?: string) {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return;
  const supabase = getSupabaseBrowser();
  if (supabase) {
    const { error } = await supabase.from("training_sessions").upsert({
      team_code: normalized,
      team_name: session.settings.teamName,
      state: session,
      updated_by: userId ?? null
    }, { onConflict: "team_code" });
    if (error) throw new Error(error.message);
    return;
  }
  const serialized = JSON.stringify(session);
  localStorage.setItem(localKey(normalized), serialized);
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel(channelName(normalized));
    channel.postMessage(session);
    channel.close();
  }
}

export function subscribeSharedSession(code: string, onSession: (session: TrainingSession) => void) {
  const normalized = code.trim().toUpperCase();
  const supabase = getSupabaseBrowser();
  if (supabase) {
    const channel = supabase.channel(channelName(normalized)).on(
      "postgres_changes",
      { event: "*", schema: "public", table: "training_sessions", filter: `team_code=eq.${normalized}` },
      (payload) => {
        const row = payload.new as { state?: TrainingSession };
        if (row.state) onSession(row.state);
      }
    ).subscribe();
    return () => { supabase.removeChannel(channel); };
  }
  const broadcast = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(channelName(normalized)) : undefined;
  const receive = (event: MessageEvent<TrainingSession>) => onSession(event.data);
  broadcast?.addEventListener("message", receive);
  const storage = (event: StorageEvent) => {
    if (event.key === localKey(normalized) && event.newValue) onSession(JSON.parse(event.newValue) as TrainingSession);
  };
  window.addEventListener("storage", storage);
  return () => {
    broadcast?.removeEventListener("message", receive);
    broadcast?.close();
    window.removeEventListener("storage", storage);
  };
}

export function subscribePresence(code: string, profile: UserProfile, onMembers: (members: UserProfile[]) => void) {
  const normalized = code.trim().toUpperCase();
  const supabase = getSupabaseBrowser();
  if (supabase) {
    const channel = supabase.channel(`presence:${normalized}`, { config: { presence: { key: profile.id } } });
    channel.on("presence", { event: "sync" }, () => {
      const members = Object.values(channel.presenceState()).flatMap((entries) => entries).map((entry) => (entry as unknown as { profile: UserProfile }).profile).filter(Boolean);
      onMembers(Array.from(new Map(members.map((member) => [member.id, member])).values()));
    }).subscribe(async (status) => {
      if (status === "SUBSCRIBED") await channel.track({ profile, onlineAt: new Date().toISOString() });
    });
    return () => { supabase.removeChannel(channel); };
  }
  const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(`web-hug-presence:${normalized}`) : undefined;
  const members = new Map<string, { profile: UserProfile; seenAt: number }>([[profile.id, { profile, seenAt: Date.now() }]]);
  const publish = () => {
    channel?.postMessage({ type: "presence", profile });
    const now = Date.now();
    for (const [id, member] of members) if (now - member.seenAt > 12_000) members.delete(id);
    onMembers(Array.from(members.values()).map((member) => member.profile));
  };
  const receive = (event: MessageEvent<{ type: string; profile: UserProfile }>) => {
    if (event.data.type === "hello") publish();
    if (event.data.type === "presence") {
      members.set(event.data.profile.id, { profile: event.data.profile, seenAt: Date.now() });
      onMembers(Array.from(members.values()).map((member) => member.profile));
    }
  };
  channel?.addEventListener("message", receive);
  channel?.postMessage({ type: "hello", profile });
  publish();
  const heartbeat = window.setInterval(publish, 4_000);
  return () => {
    window.clearInterval(heartbeat);
    channel?.postMessage({ type: "leave", profile });
    channel?.removeEventListener("message", receive);
    channel?.close();
  };
}
