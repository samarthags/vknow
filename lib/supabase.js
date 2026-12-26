import { createClient } from '@supabase/supabase-js';
const clean = value => String(value || '').trim().replace(/^["']|["']$/g, '');
function cleanUrl(value){const v=clean(value);if(!v)return '';return (v.match(/^https?:\/\//i)?v:`https://${v}`).replace(/\/+$/,'').replace(/\/(rest|auth)\/v1.*$/i,'');}
const url=cleanUrl(import.meta.env.VITE_SUPABASE_URL), anonKey=clean(import.meta.env.VITE_SUPABASE_ANON_KEY);
let client=null,failed=false;
if(url&&anonKey){try{client=createClient(url,anonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});}catch{failed=true;}}
export const supabase=client;
export const isConfigured=Boolean(client);
export const configFailed=failed;
export function watchAuth(callback){
  if(!supabase){callback(null);return ()=>{};}
  let active=true;
  supabase.auth.getSession().then(({data})=>{if(active)callback(data.session?.user||null);}).catch(()=>{if(active)callback(null);});
  const {data}=supabase.auth.onAuthStateChange((_event,session)=>{if(active)callback(session?.user||null);});
  return ()=>{active=false;data.subscription.unsubscribe();};
}
export async function signInWithGoogle(){
  if(!supabase)throw new Error('not-configured');
  const redirectTo=window.location.origin+window.location.pathname;
  const {error}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo,queryParams:{prompt:'select_account'}}});
  if(error)throw error;
}
export async function signOutUser(){if(!supabase)return;const {error}=await supabase.auth.signOut();if(error)throw error;}
