import { createClient, SupabaseClient, type User } from "@supabase/supabase-js";
import type { ChatMessage, ChatSession } from "../types";

let _client: SupabaseClient | null = null;

/** Supabase is optional: without VITE_SUPABASE_URL/ANON_KEY the app runs fully local. */
export function getSupabase(): SupabaseClient | null {
  if (_client) return _client;
  const url = (import.meta as any).env?.VITE_SUPABASE_URL;
  const key = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY;
  if (!url || !key || url.includes("your-project")) return null;
  // persistSession: signed-in users stay signed in on this device
  _client = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } });
  return _client;
}

export const accountsEnabled = () => !!getSupabase();

/* ─────────────── Accounts (email one-time code) ─────────────── */

export async function sendLoginCode(email: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) throw new Error("Accounts are not set up");
  const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error) throw error;
}

export async function verifyLoginCode(email: string, token: string): Promise<User> {
  const sb = getSupabase();
  if (!sb) throw new Error("Accounts are not set up");
  const { data, error } = await sb.auth.verifyOtp({ email, token, type: "email" });
  if (error || !data.user) throw error || new Error("Invalid code");
  return data.user;
}

export async function currentUser(): Promise<User | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.user ?? null;
}

export async function signOut(): Promise<void> {
  await getSupabase()?.auth.signOut().catch(() => {});
}

/** Deletes every saved conversation of the signed-in user (rows are scoped by RLS). */
export async function deleteMyHistory(): Promise<void> {
  const sb = getSupabase();
  if (!sb || !(await currentUser())) return;
  // Messages cascade from sessions; deleting both keeps it correct if the FK changes
  const m = await sb.from("chat_messages").delete().not("id", "is", null);
  if (m.error) throw m.error;
  const s = await sb.from("chat_sessions").delete().not("id", "is", null);
  if (s.error) throw s.error;
}

/* ─────────────── Conversation history ─────────────── */

export async function createSession(userLabel: string): Promise<ChatSession | null> {
  const sb = getSupabase();
  if (!sb || !(await currentUser())) return null;
  const { data, error } = await sb.from("chat_sessions").insert({ user_label: userLabel }).select().single();
  if (error) {
    console.warn("createSession", error);
    return null;
  }
  return data as ChatSession;
}

export async function listSessions(): Promise<ChatSession[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb.from("chat_sessions").select("*").order("created_at", { ascending: false }).limit(100);
  if (error) {
    console.warn("listSessions", error);
    return [];
  }
  return (data || []) as ChatSession[];
}

export async function listMessages(sessionId: string): Promise<ChatMessage[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb.from("chat_messages").select("*").eq("session_id", sessionId).order("created_at", { ascending: true });
  if (error) {
    console.warn("listMessages", error);
    return [];
  }
  return (data || []) as ChatMessage[];
}

export async function saveMessage(sessionId: string, role: "user" | "assistant", content: string, language = "en"): Promise<void> {
  const sb = getSupabase();
  if (!sb || !content.trim()) return;
  await sb.from("chat_messages").insert({ session_id: sessionId, role, content, language });
}

export async function countMemories(): Promise<number> {
  const sb = getSupabase();
  if (!sb || !(await currentUser())) return 0;
  const { count } = await sb.from("chat_messages").select("*", { count: "exact", head: true });
  return count || 0;
}
