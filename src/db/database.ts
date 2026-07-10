import Dexie, { type Table } from "dexie";
import type {
  BirthPlanAnswer,
  Note,
  PregnancyProfile,
  PurchaseState,
  TimelineState,
  TipState
} from "@/data/schema";
import { configureDatabase, databaseName, databaseVersion } from "@/db/migrations";

export type DatabaseMetadataRecord = {
  key: string;
  value: string;
  updated_at: string;
};

export class BabyStepsDatabase extends Dexie {
  profile!: Table<PregnancyProfile, string>;
  timeline_state!: Table<TimelineState, string>;
  purchase_state!: Table<PurchaseState, string>;
  tip_state!: Table<TipState, string>;
  notes!: Table<Note, string>;
  birth_plan_answers!: Table<BirthPlanAnswer, string>;
  metadata!: Table<DatabaseMetadataRecord, string>;

  constructor() {
    super(databaseName);
    configureDatabase(this);
  }
}

export const db = new BabyStepsDatabase();

export async function ensureDatabaseMetadata() {
  const now = new Date().toISOString();
  await db.metadata.put({
    key: "database_version",
    value: String(databaseVersion),
    updated_at: now
  });
}

export async function resetLocalUserState() {
  await db.transaction(
    "rw",
    [db.profile, db.timeline_state, db.purchase_state, db.tip_state, db.notes, db.birth_plan_answers],
    async () => {
      await Promise.all([
        db.profile.clear(),
        db.timeline_state.clear(),
        db.purchase_state.clear(),
        db.tip_state.clear(),
        db.notes.clear(),
        db.birth_plan_answers.clear()
      ]);
    }
  );
  await ensureDatabaseMetadata();
}
