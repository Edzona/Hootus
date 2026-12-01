// Dummy local values: nothing listens here and every request to it is blocked.
export const SUPABASE_URL = 'http://127.0.0.1:54399'
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_e2e_dummy'
export const PREVIEW_PORT = 4173
// supabase-js default: sb-<first hostname label>-auth-token
export const STORAGE_KEY = `sb-${new URL(SUPABASE_URL).hostname.split('.')[0]}-auth-token`
