import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env?.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env?.VITE_SUPABASE_ANON_KEY;

export const hasSupabaseConfig = Boolean(supabaseUrl && supabaseAnonKey);

// Device + PIN login does not require the owner's Supabase credentials.
export const supabase = createClient(
  supabaseUrl || 'http://127.0.0.1:1',
  supabaseAnonKey || 'unconfigured',
  {
    global: hasSupabaseConfig
      ? undefined
      : {
          fetch: async () => {
            throw new Error('Konfigurasi Supabase belum tersedia untuk akun Owner.');
          },
        },
    auth: {
      persistSession: hasSupabaseConfig,
      autoRefreshToken: hasSupabaseConfig,
      detectSessionInUrl: hasSupabaseConfig,
    },
  }
);
