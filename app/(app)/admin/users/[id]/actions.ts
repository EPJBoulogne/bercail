"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function updateUserInfo(formData: FormData) {
  const supabase = await createClient();
  const id = formData.get("id") as string;
  const name = formData.get("name") as string;
  const phone = formData.get("phone") as string;

  const { error } = await supabase
    .from("profiles")
    .update({ name, phone: phone || null })
    .eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath(`/admin/users/${id}`);
}

export async function setAdmin(userId: string, makeAdmin: boolean) {
  const supabase = await createClient();

  if (makeAdmin) {
    const { error } = await supabase
      .from("profiles")
      .update({ system_role: "admin" })
      .eq("id", userId);
    if (error) throw new Error(error.message);
  } else {
    // En redescendant d'admin, le rôle système retombe sur ce que les
    // toggles "Responsable" par département indiquent réellement.
    const { data: managerRows } = await supabase
      .from("department_members")
      .select("id")
      .eq("user_id", userId)
      .eq("is_manager", true)
      .limit(1);
    const newRole = managerRows && managerRows.length > 0 ? "dept_manager" : "member";
    const { error } = await supabase
      .from("profiles")
      .update({ system_role: newRole })
      .eq("id", userId);
    if (error) throw new Error(error.message);
  }

  revalidatePath(`/admin/users/${userId}`);
  revalidatePath("/admin/users");
}

export async function addUserToDepartment(formData: FormData) {
  const supabase = await createClient();
  const userId = formData.get("userId") as string;
  const departmentId = formData.get("departmentId") as string;
  if (!departmentId) return;

  const { error } = await supabase
    .from("department_members")
    .insert({ user_id: userId, department_id: departmentId });
  if (error) throw new Error(error.message);

  revalidatePath(`/admin/users/${userId}`);
}

export async function removeUserFromDepartment(formData: FormData) {
  const supabase = await createClient();
  const userId = formData.get("userId") as string;
  const departmentId = formData.get("departmentId") as string;

  const { error } = await supabase
    .from("department_members")
    .delete()
    .eq("user_id", userId)
    .eq("department_id", departmentId);
  if (error) throw new Error(error.message);

  revalidatePath(`/admin/users/${userId}`);
}

export async function toggleManager(formData: FormData) {
  const supabase = await createClient();
  const departmentId = formData.get("departmentId") as string;
  const userId = formData.get("userId") as string;
  const isManager = formData.get("isManager") === "true";
  const { error } = await supabase
    .from("department_members")
    .update({ is_manager: isManager })
    .eq("department_id", departmentId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
  revalidatePath(`/admin/users/${userId}`);
}