import Link from "next/link";
import type { ChordDisplayMode } from "@/lib/chordDisplay";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AccountSection } from "./AccountSection";
import { PreferencesForm } from "./PreferencesForm";
import { SecuritySection } from "./SecuritySection";
import { InstallPrompt } from "@/components/InstallPrompt";

export default async function PreferencesPage({
  searchParams,
}: {
  searchParams: { tab?: string };
}) {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData) redirect("/login");
  const userId = claimsData.claims.sub as string;
  const userEmail = claimsData.claims.email as string;
  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "name, phone, system_role, reminders_enabled, reminders_push_enabled, remind_day_before, remind_2days_before, remind_week_before, notify_on_invite, notify_on_invite_push, default_department_id, nashville_display_mode"
    )
    .eq("id", userId)
    .single();
  const { data: memberships } = await supabase
    .from("department_members")
    .select("departments(id, name, color, is_worship)")
    .eq("user_id", userId);
  const myDepartments = (memberships ?? [])
    .map((m: any) => m.departments)
    .filter(Boolean);
  const isWorshipMember =
    profile?.system_role === "admin" ||
    myDepartments.some((d: any) => d.is_worship);
  const tab =
    searchParams.tab === "preferences"
      ? "preferences"
      : searchParams.tab === "security"
      ? "security"
      : "account";
  return (
    <div className="p-6 md:p-8">
      <div className="mb-6 max-w-sm">
        <InstallPrompt />
      </div>
      <h1 className="font-display text-xl font-semibold mb-1">Mon compte</h1>
      <p className="text-sm text-gray-500 mb-6">
        Vos informations et vos réglages personnels.
      </p>
      
      <div className="flex gap-2 mb-6">
        <Link
          href="/preferences?tab=account"
          className={`text-sm rounded-md px-3 py-1.5 ${
            tab === "account" ? "bg-accent text-white" : "border border-gray-300"
          }`}
        >
          Informations
        </Link>
        <Link
          href="/preferences?tab=preferences"
          className={`text-sm rounded-md px-3 py-1.5 ${
            tab === "preferences" ? "bg-accent text-white" : "border border-gray-300"
          }`}
        >
          Préférences
        </Link>
        <Link
          href="/preferences?tab=security"
          className={`text-sm rounded-md px-3 py-1.5 ${
            tab === "security" ? "bg-accent text-white" : "border border-gray-300"
          }`}
        >
          Sécurité
        </Link>
      </div>
      {tab === "account" && (
        <AccountSection
          name={profile?.name ?? ""}
          email={userEmail ?? ""}
          phone={profile?.phone ?? null}
        />
      )}
      {tab === "preferences" && (
        <PreferencesForm
          remindersEnabled={profile?.reminders_enabled ?? true}
          remindDayBefore={profile?.remind_day_before ?? true}
          remind2DaysBefore={profile?.remind_2days_before ?? false}
          remindWeekBefore={profile?.remind_week_before ?? false}
          notifyOnInvite={profile?.notify_on_invite ?? true}
          defaultDepartmentId={profile?.default_department_id ?? null}
          departments={myDepartments}
          isManager={profile?.system_role === "dept_manager"}
          isWorshipMember={isWorshipMember}
          nashvilleDisplayMode={(profile?.nashville_display_mode as ChordDisplayMode) ?? "chords"}
          remindersPushEnabled={profile?.reminders_push_enabled ?? false}
          notifyOnInvitePush={profile?.notify_on_invite_push ?? false}
        />
      )}
      {tab === "security" && <SecuritySection email={userEmail ?? ""} />}
    </div>
  );
}