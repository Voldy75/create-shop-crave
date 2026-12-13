import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sameOriginUrl } from "@/lib/utils";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = sameOriginUrl(searchParams.get("next"), origin, "/chat");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(next);
    }
  }

  // On error, redirect back to landing with error message
  return NextResponse.redirect(`${origin}/?error=auth_failed`);
}
