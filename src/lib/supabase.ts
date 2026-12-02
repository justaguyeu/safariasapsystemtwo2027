import { createClient } from "@supabase/supabase-js";

const URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "https://bccblasysmbybssmvswl.supabase.co";
const ANON =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjY2JsYXN5c21ieWJzc212c3dsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODExMjIyNzIsImV4cCI6MjA5NjY5ODI3Mn0.7NRKYuEY9DkgldkLK9QiDsIcFXo3kdSknwb978RCwL4";

export const sb = createClient(URL, ANON, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
