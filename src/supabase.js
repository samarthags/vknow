import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isConfigured = Boolean(url && anonKey);

export const supabase = isConfigured
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export function watchAuth(callback) {
  if (!supabase) {
    callback(null);
    return () => {};
  }
  let active = true;
  supabase.auth.getSession().then(({ data }) => {
    if (active) callback(data.session ? data.session.user : null);
  });
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    if (active) callback(session ? session.user : null);
  });
  return () => {
    active = false;
    data.subscription.unsubscribe();
  };
}

export async function signInWithGoogle() {
  if (!supabase) throw new Error("not-configured");
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: window.location.origin,
      queryParams: { prompt: "select_account" },
    },
  });
  if (error) throw error;
}

export async function signOutUser() {
  if (!supabase) return;
  await supabase.auth.signOut();
}
