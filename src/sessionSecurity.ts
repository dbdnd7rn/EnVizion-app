import { supabase } from "./supabase";

export async function signOutOtherDevices() {
  const { error } = await supabase.auth.signOut({ scope: "others" });
  if (error) throw error;
}
