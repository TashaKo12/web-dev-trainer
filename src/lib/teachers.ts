import { cloudAvailable, getCloudCode, rpc, setOwner } from "./cloud";

// «Мой педагог» and the teacher's requests to a student. Everything lives on the server (supabase/update-2026-11-30-teacher-requests.sql),
// nothing of it goes into the progress, so there is nothing to merge.

export type Teacher = { id: string; name: string };
export type RequestField = "name" | "teacher";
export type TeacherRequest = {
  id: string;
  teacher: string;
  fields: RequestField[];
  question: string | null;
  answer?: string | null;
  created_at: string;
  answered_at?: string | null;
};

/** Fired when the student's teacher changed on the server, so «Педагог» on the page shows it at once. */
export const TEACHER_CHANGED = "wdt-teacher-changed";

export const FIELD_LABELS: Record<RequestField, string> = { name: "Имя и фамилия", teacher: "Педагог" };

export async function listTeachers(): Promise<{ teachers: Teacher[]; mine: string | null }> {
  const res = await rpc<{ teachers: Teacher[]; mine: string | null }>("list_teachers", { p_code: getCloudCode() });
  return { teachers: res?.teachers ?? [], mine: res?.mine ?? null };
}

export async function setTeacher(id: string | null) {
  const code = getCloudCode();
  if (!code) throw new Error("no account");
  const ok = await rpc<boolean>("set_teacher", { p_code: code, p_teacher: id });
  if (!ok) throw new Error("no account");
}

/** Open requests from a teacher; an empty list when offline, signed out or the server is not updated yet. */
export async function myRequests(): Promise<TeacherRequest[]> {
  const code = getCloudCode();
  if (!cloudAvailable || !code) return [];
  try {
    return (await rpc<TeacherRequest[]>("my_requests", { p_code: code })) ?? [];
  } catch {
    return [];
  }
}

export async function answerRequest(id: string, values: { name?: string; surname3?: string; teacher?: string | null; answer?: string }) {
  const code = getCloudCode();
  if (!code) throw new Error("no account");
  const owner = await rpc<{ name: string; surname3: string } | null>("answer_request", {
    p_code: code,
    p_id: id,
    p_name: values.name ?? null,
    p_surname3: values.surname3 ?? null,
    p_teacher: values.teacher ?? null,
    p_answer: values.answer ?? null,
  });
  // the name shown on this device follows the corrected one
  if (owner?.name && owner.surname3) setOwner(owner);
  if (values.teacher) window.dispatchEvent(new Event(TEACHER_CHANGED));
  return owner;
}
