import { z } from "zod";

export const seedSchemaVersion = "1.0.0";

export const sourceReferenceSchema = z.object({
  source_sheet: z.string().min(1),
  source_row: z.number().int().positive()
});

export const seedPrioritySchema = z.enum(["hoog", "middel", "laag"]).nullable();
export const seedStatusSchema = z.enum(["to_do", "afgerond"]).nullable();
export const pregnancyPhaseSchema = z.enum([
  "voor_zwangerschap",
  "zwangerschap",
  "postpartum",
  "eerste_levensjaar",
  "tweede_levensjaar"
]);

export const appModuleSchema = z.enum([
  "timeline",
  "purchase_planner",
  "general_tips",
  "hospital_bag",
  "care_bag",
  "birth_plan",
  "freebies_discounts",
  "safety_guidance"
]);

export const timelineItemSchema = sourceReferenceSchema.extend({
  id: z.string().min(1),
  pregnancy_week: z.number().int().min(0).max(50).nullable(),
  pregnancy_month: z.number().int().min(1).max(13).nullable(),
  trimester: z.number().int().min(1).max(3).nullable(),
  phase: pregnancyPhaseSchema,
  source_start_date: z.string().nullable(),
  source_end_date: z.string().nullable(),
  title: z.string().min(1),
  original_text: z.string().min(1),
  cleaned_text: z.string().min(1),
  category: z.string().min(1),
  priority: seedPrioritySchema,
  status: seedStatusSchema,
  timing_hint: z.string().nullable(),
  info_note: z.string().nullable(),
  resource_ids: z.array(z.string())
});

export const purchasePhaseSchema = sourceReferenceSchema.extend({
  id: z.string().min(1),
  code: z.string().min(1),
  title: z.string().min(1),
  item_ids: z.array(z.string())
});

export const purchaseItemSchema = sourceReferenceSchema.extend({
  id: z.string().min(1),
  phase_code: z.string().min(1),
  phase_label: z.string().min(1),
  category: z.string().nullable(),
  title: z.string().min(1),
  original_text: z.string().min(1),
  cleaned_text: z.string().min(1),
  priority: seedPrioritySchema,
  status: seedStatusSchema,
  notes: z.string().nullable(),
  quantity: z.number().nullable(),
  resource_ids: z.array(z.string())
});

export const tipGroupSchema = sourceReferenceSchema.extend({
  id: z.string().min(1),
  group_nr: z.number().int().positive(),
  title: z.string().min(1),
  app_module: appModuleSchema,
  item_ids: z.array(z.string())
});

export const tipItemSchema = sourceReferenceSchema.extend({
  id: z.string().min(1),
  group_nr: z.number().int().positive(),
  group_title: z.string().min(1),
  app_module: appModuleSchema,
  category: z.string().nullable(),
  title: z.string().min(1),
  body: z.string().nullable(),
  original_text: z.string().min(1),
  cleaned_text: z.string().min(1),
  resource_type: z.string().nullable(),
  url: z.string().url().nullable(),
  tags: z.array(z.string()),
  favorite: z.boolean(),
  resource_ids: z.array(z.string())
});

export const resourceLinkSchema = sourceReferenceSchema.extend({
  id: z.string().min(1),
  label: z.string().min(1),
  url: z.string().url(),
  domain: z.string().min(1),
  category: z.string().nullable(),
  verified_at: z.string().nullable()
});

const seedMetadataSchema = z.object({
  schema_version: z.literal(seedSchemaVersion),
  generated_at: z.string().datetime(),
  source_workbook: z.string().min(1)
});

export const timelineSeedFileSchema = seedMetadataSchema.extend({
  items: z.array(timelineItemSchema),
  summary: z.object({
    item_count: z.number().int().nonnegative(),
    week_marker_count: z.number().int().nonnegative(),
    month_marker_count: z.number().int().nonnegative()
  })
});

export const purchasesSeedFileSchema = seedMetadataSchema.extend({
  phases: z.array(purchasePhaseSchema),
  items: z.array(purchaseItemSchema),
  timeline_items: z.array(purchaseItemSchema),
  summary: z.object({
    phase_count: z.number().int().nonnegative(),
    item_count: z.number().int().nonnegative(),
    timeline_item_count: z.number().int().nonnegative()
  })
});

export const tipsSeedFileSchema = seedMetadataSchema.extend({
  groups: z.array(tipGroupSchema),
  items: z.array(tipItemSchema),
  summary: z.object({
    group_count: z.number().int().nonnegative(),
    item_count: z.number().int().nonnegative()
  })
});

export const resourcesSeedFileSchema = seedMetadataSchema.extend({
  items: z.array(resourceLinkSchema),
  summary: z.object({
    item_count: z.number().int().nonnegative()
  })
});

export const pregnancyProfileSchema = z.object({
  id: z.string().min(1),
  dating_method: z.enum(["last_menstrual_period", "due_date"]),
  last_menstrual_period: z.string().nullable(),
  due_date: z.string().nullable(),
  pregnancy_start_date: z.string().nullable(),
  current_week: z.number().int().min(0).max(50).nullable(),
  preferred_language: z.literal("nl"),
  couple_mode_enabled: z.boolean(),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime()
});

export const timelineStateSchema = z.object({
  item_id: z.string().min(1),
  completed: z.boolean(),
  completed_at: z.string().datetime().nullable(),
  hidden: z.boolean(),
  assigned_to: z.string().nullable(),
  updated_at: z.string().datetime()
});

export const purchaseStateSchema = z.object({
  item_id: z.string().min(1),
  bought: z.boolean(),
  bought_at: z.string().datetime().nullable(),
  hidden: z.boolean(),
  notes: z.string().nullable(),
  updated_at: z.string().datetime()
});

export const tipStateSchema = z.object({
  item_id: z.string().min(1),
  favorite: z.boolean(),
  completed: z.boolean(),
  updated_at: z.string().datetime()
});

export const noteSchema = z.object({
  id: z.string().min(1),
  linked_entity_type: z.string().min(1),
  linked_entity_id: z.string().min(1),
  title: z.string().nullable(),
  body: z.string(),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime()
});

export const birthPlanAnswerSchema = z.object({
  question_id: z.string().min(1),
  answer: z.string(),
  updated_at: z.string().datetime()
});

export const userStateSchema = z.object({
  profile: pregnancyProfileSchema.nullable(),
  timeline_state: z.array(timelineStateSchema),
  purchase_state: z.array(purchaseStateSchema),
  tip_state: z.array(tipStateSchema),
  notes: z.array(noteSchema),
  birth_plan_answers: z.array(birthPlanAnswerSchema)
});

export type SourceReference = z.infer<typeof sourceReferenceSchema>;
export type TimelineItem = z.infer<typeof timelineItemSchema>;
export type PurchasePhase = z.infer<typeof purchasePhaseSchema>;
export type PurchaseItem = z.infer<typeof purchaseItemSchema>;
export type TipGroup = z.infer<typeof tipGroupSchema>;
export type TipItem = z.infer<typeof tipItemSchema>;
export type ResourceLink = z.infer<typeof resourceLinkSchema>;
export type TimelineSeedFile = z.infer<typeof timelineSeedFileSchema>;
export type PurchasesSeedFile = z.infer<typeof purchasesSeedFileSchema>;
export type TipsSeedFile = z.infer<typeof tipsSeedFileSchema>;
export type ResourcesSeedFile = z.infer<typeof resourcesSeedFileSchema>;
export type PregnancyProfile = z.infer<typeof pregnancyProfileSchema>;
export type TimelineState = z.infer<typeof timelineStateSchema>;
export type PurchaseState = z.infer<typeof purchaseStateSchema>;
export type TipState = z.infer<typeof tipStateSchema>;
export type Note = z.infer<typeof noteSchema>;
export type BirthPlanAnswer = z.infer<typeof birthPlanAnswerSchema>;
export type UserState = z.infer<typeof userStateSchema>;
