import type { PregnancyProfile } from "@/data/schema";
import { db, ensureDatabaseMetadata } from "@/db/database";
import { calculatePregnancyProgress, type PregnancyProgress } from "@/lib/pregnancyDates";

const profileId = "default";

export async function getProfile(): Promise<PregnancyProfile | null> {
  await ensureDatabaseMetadata();
  return (await db.profile.get(profileId)) ?? null;
}

export async function saveProfile(profile: Omit<PregnancyProfile, "id" | "created_at" | "updated_at">) {
  const existing = await db.profile.get(profileId);
  const now = new Date().toISOString();
  const record: PregnancyProfile = {
    // The date form does not know the birth date, so keep the saved one.
    birth_date: existing?.birth_date ?? null,
    ...profile,
    id: profileId,
    created_at: existing?.created_at ?? now,
    updated_at: now
  };

  await db.profile.put(record);
  // Ask the browser to keep local data; a refusal changes nothing.
  void navigator.storage?.persist?.().catch(() => {});
  return record;
}

export async function saveBirthDate(date: string | null) {
  const existing = await db.profile.get(profileId);
  if (!existing) {
    throw new Error("No profile to update.");
  }
  await db.profile.put({ ...existing, birth_date: date, updated_at: new Date().toISOString() });
}

export async function getProfileProgress(): Promise<PregnancyProgress | null> {
  const profile = await getProfile();

  if (!profile) {
    return null;
  }

  return {
    ...calculatePregnancyProgress({
      dating_method: profile.dating_method,
      last_menstrual_period: profile.last_menstrual_period,
      due_date: profile.due_date
    }),
    birth_date: profile.birth_date ?? null
  };
}

export async function clearProfile() {
  await db.profile.delete(profileId);
}
