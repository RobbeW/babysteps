import type Dexie from "dexie";

export const databaseName = "babysteps";
export const databaseVersion = 1;

export const databaseStores = {
  profile: "id, updated_at",
  timeline_state: "item_id, completed, hidden, updated_at",
  purchase_state: "item_id, bought, hidden, updated_at",
  tip_state: "item_id, favorite, completed, updated_at",
  notes: "id, linked_entity_type, linked_entity_id, updated_at",
  birth_plan_answers: "question_id, updated_at",
  metadata: "key"
};

export function configureDatabase(db: Dexie) {
  db.version(databaseVersion).stores(databaseStores);
}
