import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://mdcezkkvmvjgdajtrrgi.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_GP8iD9PlUsHGAk2-PRD25w_VuE5cMvJ';
export const CURRENT_USER_ID = '00000000-0000-0000-0000-000000000001';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});
