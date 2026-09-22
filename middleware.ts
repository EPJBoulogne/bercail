import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { CookieOptions } from '@supabase/ssr';

// Rafraîchit la session Supabase à chaque navigation, pour que
// l'utilisateur ne soit pas déconnecté silencieusement en cours de route.
export async function middleware(request: NextRequest) {
  const tStart = Date.now();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const tBeforeClaims = Date.now();
  await supabase.auth.getClaims();
  const tEnd = Date.now();

  // [PERF] instrumentation temporaire — à retirer après mesure
  console.log(
    `[perf] MIDDLEWARE ${request.nextUrl.pathname} | getClaims=${tEnd - tBeforeClaims}ms | total=${tEnd - tStart}ms | START=${tStart} END=${tEnd}`
  );

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};