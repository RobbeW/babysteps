import {
  purchasesSeedFileSchema,
  resourcesSeedFileSchema,
  timelineSeedFileSchema,
  tipsSeedFileSchema,
  type PurchasesSeedFile,
  type ResourcesSeedFile,
  type TimelineSeedFile,
  type TipsSeedFile
} from "../schema";

export function validateTimelineSeed(data: unknown): TimelineSeedFile {
  return timelineSeedFileSchema.parse(data);
}

export function validatePurchasesSeed(data: unknown): PurchasesSeedFile {
  return purchasesSeedFileSchema.parse(data);
}

export function validateTipsSeed(data: unknown): TipsSeedFile {
  return tipsSeedFileSchema.parse(data);
}

export function validateResourcesSeed(data: unknown): ResourcesSeedFile {
  return resourcesSeedFileSchema.parse(data);
}

export function validateSeedFiles(seedFiles: {
  timeline: unknown;
  purchases: unknown;
  tips: unknown;
  resources: unknown;
}) {
  return {
    timeline: validateTimelineSeed(seedFiles.timeline),
    purchases: validatePurchasesSeed(seedFiles.purchases),
    tips: validateTipsSeed(seedFiles.tips),
    resources: validateResourcesSeed(seedFiles.resources)
  };
}
