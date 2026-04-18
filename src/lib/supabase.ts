import { createClient } from '@supabase/supabase-js';

let supabaseInstance: any = null;

function getSupabase() {
  if (supabaseInstance) return supabaseInstance;

  const supabaseUrl = (import.meta as any).env.VITE_SUPABASE_URL;
  const supabaseAnonKey = (import.meta as any).env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      'Supabase credentials missing. Please add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your project secrets in the Secrets panel.'
    );
  }

  supabaseInstance = createClient(supabaseUrl, supabaseAnonKey);
  return supabaseInstance;
}

// Export a proxy that initializes the client on first access
export const supabase = new Proxy({} as any, {
  get(_, prop) {
    const instance = getSupabase();
    return instance[prop];
  },
  apply(target, thisArg, argumentsList) {
    const instance = getSupabase();
    return Reflect.apply(instance, thisArg, argumentsList);
  }
});

// Constants from Firebase for backward compatibility or mapping
export const USERNAME_DOMAIN = 'madrasa.app';

export function sanitizeUsername(username: string) {
  return username.trim().toLowerCase().replace(/\s+/g, '');
}

export function isValidUsername(username: string) {
  const sanitized = sanitizeUsername(username);
  return sanitized.length > 0 && /^[a-z0-9.]+$/.test(sanitized);
}

export function usernameToEmail(username: string) {
  return `${sanitizeUsername(username)}@${USERNAME_DOMAIN}`;
}

export function emailToUsername(email: string) {
  return email.split('@')[0];
}

export async function handleSupabaseError<T>(promise: Promise<{ data: T | null; error: any }>): Promise<T> {
  const { data, error } = await promise;
  if (error) {
    console.error('Supabase Error:', error);
    throw new Error(error.message);
  }
  return data as T;
}
