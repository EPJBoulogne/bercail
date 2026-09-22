import { type NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { EmailOtpType } from "@supabase/supabase-js";
import type { CookieOptions } from '@supabase/ssr';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const nextParam = searchParams.get("next");

  // Destination explicite si elle est fournie dans le lien, sinon on
  // retombe sur une déduction à partir du type. Le contrôle sur "/" et
  // "//" évite qu'un lien forgé ne redirige vers un domaine externe.
  const isSafeNext =
    !!nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//");
  const fallback =
    type === "recovery"
      ? "/reset-password"
      : type === "email_change"
      ? "/preferences"
      : "/en-attente";
  const destination = isSafeNext ? nextParam! : fallback;

  // Les cookies posés par Supabase sont collectés ici puis appliqués sur
  // la réponse finale, une fois la destination connue. On ne peut pas
  // les attacher à une réponse construite à l'avance, puisque la
  // destination dépend du résultat de l'échange.
  const cookiesToApply: { name: string; value: string; options: CookieOptions }[] = [];

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach((c) => cookiesToApply.push(c));
        },
      },
    }
  );

  let authError: string | null = null;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) authError = error.message;
  } else if (token_hash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash, type });
    if (error) authError = error.message;
  } else {
    authError = "Lien incomplet ou déjà utilisé.";
  }

  // En cas d'échec, on renvoie vers une page qui explique, au lieu de
  // laisser l'utilisateur atterrir sur /login sans savoir pourquoi.
  if (authError) {
    const isRecovery = type === "recovery" || destination.startsWith("/reset-password");
    const failTarget = isRecovery
      ? "/forgot-password?error=lien_invalide"
      : "/login?error=lien_invalide";
    return NextResponse.redirect(`${origin}${failTarget}`);
  }

  const response = NextResponse.redirect(`${origin}${destination}`);
  cookiesToApply.forEach(({ name, value, options }) =>
    response.cookies.set(name, value, options)
  );

  // Une fois un changement d'email confirmé, synchronise la copie
  // dénormalisée dans profiles (utilisée pour l'affichage/recherche)
  // avec la vraie adresse désormais active côté auth.
  if (type === "email_change") {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user?.email) {
      await supabase.from("profiles").update({ email: user.email }).eq("id", user.id);
    }
  }

  return response;
}