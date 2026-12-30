import { createClient } from '@supabase/supabase-js'
// anon-кілт ашық жарияланады: қауіпсіздікті RLS қамтамасыз етеді (daryn_space_schema.sql)
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)
