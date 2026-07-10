import purchasesSeedRaw from "@/data/seed/purchases.json";
import resourcesSeedRaw from "@/data/seed/resources.json";
import timelineSeedRaw from "@/data/seed/timeline.json";
import tipsSeedRaw from "@/data/seed/tips.json";
import type { PurchasesSeedFile, ResourcesSeedFile, TimelineSeedFile, TipsSeedFile } from "@/data/schema";

export const timelineSeed = timelineSeedRaw as TimelineSeedFile;
export const purchasesSeed = purchasesSeedRaw as PurchasesSeedFile;
export const tipsSeed = tipsSeedRaw as TipsSeedFile;
export const resourcesSeed = resourcesSeedRaw as ResourcesSeedFile;

export function getSeedSummary() {
  return {
    timeline: timelineSeed.summary,
    purchases: purchasesSeed.summary,
    tips: tipsSeed.summary,
    resources: resourcesSeed.summary
  };
}
