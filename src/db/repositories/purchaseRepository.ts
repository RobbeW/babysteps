import { purchaseCopy } from "@/data/copy";
import type { PurchaseItem, PurchaseState } from "@/data/schema";
import { db } from "@/db/database";
import { purchasesSeed } from "@/db/repositories/seedRepository";

export type PurchaseItemView = PurchaseItem & {
  bought: boolean;
  bought_at: string | null;
  hidden: boolean;
  user_notes: string | null;
  state_updated_at: string | null;
};

export type PurchaseProgress = {
  total: number;
  bought: number;
  open: number;
  completion_percentage: number;
};

function defaultPurchaseState(itemId: string): PurchaseState {
  return {
    item_id: itemId,
    bought: false,
    bought_at: null,
    hidden: false,
    notes: null,
    updated_at: new Date(0).toISOString()
  };
}

function mergePurchaseItem(item: PurchaseItem, state?: PurchaseState): PurchaseItemView {
  const mergedState = state ?? defaultPurchaseState(item.id);

  return {
    ...item,
    ...purchaseCopy[item.id],
    bought: mergedState.bought,
    bought_at: mergedState.bought_at,
    hidden: mergedState.hidden,
    user_notes: mergedState.notes,
    state_updated_at: state?.updated_at ?? null
  };
}

export function getPurchasePhases() {
  return purchasesSeed.phases;
}

export async function getPurchaseItems(): Promise<PurchaseItemView[]> {
  const states = await db.purchase_state.toArray();
  const stateById = new Map(states.map((state) => [state.item_id, state]));
  return purchasesSeed.items.map((item) => mergePurchaseItem(item, stateById.get(item.id)));
}

export async function getTimelinePurchaseItems(): Promise<PurchaseItemView[]> {
  const states = await db.purchase_state.toArray();
  const stateById = new Map(states.map((state) => [state.item_id, state]));
  return purchasesSeed.timeline_items.map((item) => mergePurchaseItem(item, stateById.get(item.id)));
}

export async function getPurchaseProgress(): Promise<PurchaseProgress> {
  const items = (await getPurchaseItems()).filter((item) => !item.hidden);
  const bought = items.filter((item) => item.bought).length;

  return {
    total: items.length,
    bought,
    open: items.length - bought,
    completion_percentage: items.length === 0 ? 0 : Math.round((bought / items.length) * 100)
  };
}

export async function setPurchaseItemBought(itemId: string, bought: boolean) {
  const existing = await db.purchase_state.get(itemId);
  const now = new Date().toISOString();

  await db.purchase_state.put({
    item_id: itemId,
    bought,
    bought_at: bought ? existing?.bought_at ?? now : null,
    hidden: existing?.hidden ?? false,
    notes: existing?.notes ?? null,
    updated_at: now
  });
}

export async function savePurchaseItemNotes(itemId: string, notes: string | null) {
  const existing = await db.purchase_state.get(itemId);
  const now = new Date().toISOString();

  await db.purchase_state.put({
    item_id: itemId,
    bought: existing?.bought ?? false,
    bought_at: existing?.bought_at ?? null,
    hidden: existing?.hidden ?? false,
    notes,
    updated_at: now
  });
}
