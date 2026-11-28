import { createClient } from "@supabase/supabase-js";

function cleanUrl(value) {
  let v = String(value || "").trim().replace(/^["']|["']$/g, "");
  if (!v) return "";
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  return v.replace(/\/+$/, "").replace(/\/(rest|auth)\/v1.*$/i, "");
}

function cleanKey(value) {
  return String(value || "").trim().replace(/^["']|["']$/g, "");
}

const url = cleanUrl(import.meta.env.VITE_SUPABASE_URL);
const anonKey = cleanKey(import.meta.env.VITE_SUPABASE_ANON_KEY);

let client = null;
let failed = false;

if (url && anonKey) {
  try {
    client = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  } catch {
    client = null;
    failed = true;
  }
}

export const supabase = client;
export const isConfigured = Boolean(client);
export const configFailed = failed;

export function watchAuth(callback) {
  if (!supabase) {
    callback(null);
    return () => {};
  }
  let active = true;
  supabase.auth
    .getSession()
    .then(({ data }) => {
      if (active) callback(data && data.session ? data.session.user : null);
    })
    .catch(() => {
      if (active) callback(null);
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
