"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function approveUser(formData: FormData) {
  const supabase = await createClient();
  const userId = formData.get("userId") as string;
  const departmentIds = formData.getAll("departmentIds") as string[];

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ status: "active" })
    .eq("id", userId);
  if (updateError) throw new Error(updateError.message);

  if (departmentIds.length > 0) {
    const rows = departmentIds.map((departmentId) => ({ department_id: departmentId, user_id: userId }));
    const { error: deptError } = await supabase.from("department_members").insert(rows);
    if (deptError) throw new Error(deptError.message);
  }

  revalidatePath("/admin/pending");
}

export async function rejectUser(formData: FormData) {
  const supabase = await createClient();
  const userId = formData.get("userId") as string;
  const { error } = await supabase
    .from("profiles")
    .update({ status: "rejected" })
    .eq("id", userId);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/pending");
}