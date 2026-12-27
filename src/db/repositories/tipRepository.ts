import { tipCopy } from "@/data/copy";
import type { TipItem, TipState } from "@/data/schema";
import { db } from "@/db/database";
import { tipsSeed } from "@/db/repositories/seedRepository";

export type TipItemView = TipItem & {
  // Workbook wording, still needed for pipe parsing and search.
  original: Pick<TipItem, "title" | "body" | "category">;
  favorite: boolean;
  completed: boolean;
  state_updated_at: string | null;
};

export type TipProgress = {
  total: number;
  completed: number;
  favorites: number;
  completion_percentage: number;
};

const dailyTipModules = new Set<TipItem["app_module"]>(["general_tips", "freebies_discounts", "birth_plan"]);

function defaultTipState(itemId: string): TipState {
  return {
    item_id: itemId,
    favorite: false,
    completed: false,
    updated_at: new Date(0).toISOString()
  };
}

function mergeTipItem(item: TipItem, state?: TipState): TipItemView {
  const mergedState = state ?? defaultTipState(item.id);

  return {
    ...item,
    ...tipCopy[item.id],
    original: { title: item.title, body: item.body, category: item.category },
    favorite: mergedState.favorite,
    completed: mergedState.completed,
    state_updated_at: state?.updated_at ?? null
  };
}

export function getTipGroups() {
  return tipsSeed.groups;
}

export async function getTipItems(): Promise<TipItemView[]> {
  const states = await db.tip_state.toArray();
  const stateById = new Map(states.map((state) => [state.item_id, state]));
  return tipsSeed.items.map((item) => mergeTipItem(item, stateById.get(item.id)));
}

export async function getTipItemsByModule(module: TipItem["app_module"]): Promise<TipItemView[]> {
  return (await getTipItems()).filter((item) => item.app_module === module);
}

export async function getTipProgress(module?: TipItem["app_module"]): Promise<TipProgress> {
  const items = module ? await getTipItemsByModule(module) : await getTipItems();
  const completed = items.filter((item) => item.completed).length;
  const favorites = items.filter((item) => item.favorite).length;

  return {
    total: items.length,
    completed,
    favorites,
    completion_percentage: items.length === 0 ? 0 : Math.round((completed / items.length) * 100)
  };
}

// Days since the epoch, so consecutive dates step through the whole pool.
function dayNumber(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

export function selectTipOfDay<T extends TipItem>(allItems: T[], date: string): T | null {
  const items = allItems.filter(
    (item) => dailyTipModules.has(item.app_module) && item.resource_type !== "korting" && item.resource_type !== "link"
  );
  if (items.length === 0) {
    return null;
  }

  const sortedItems = [...items].sort((a, b) => a.source_row - b.source_row || a.id.localeCompare(b.id));
  return sortedItems[dayNumber(date) % sortedItems.length];
}

export async function getTipOfDay(date: string): Promise<TipItemView | null> {
  return selectTipOfDay(await getTipItems(), date);
}

export async function getContextualTips(limit = 4): Promise<TipItemView[]> {
  const items = (await getTipItems()).filter((item) => dailyTipModules.has(item.app_module));
  return items.slice(0, limit);
}

export async function setTipFavorite(itemId: string, favorite: boolean) {
  const existing = await db.tip_state.get(itemId);
  const now = new Date().toISOString();

  await db.tip_state.put({
    item_id: itemId,
    favorite,
    completed: existing?.completed ?? false,
    updated_at: now
  });
}

export async function setTipItemCompleted(itemId: string, completed: boolean) {
  const existing = await db.tip_state.get(itemId);
  const now = new Date().toISOString();

  await db.tip_state.put({
    item_id: itemId,
    favorite: existing?.favorite ?? false,
    completed,
    updated_at: now
  });
}
