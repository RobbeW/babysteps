import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ExcelJS from "exceljs";
import {
  seedSchemaVersion,
  type PurchaseItem,
  type PurchasePhase,
  type PurchasesSeedFile,
  type ResourceLink,
  type ResourcesSeedFile,
  type TimelineItem,
  type TimelineSeedFile,
  type TipGroup,
  type TipItem,
  type TipsSeedFile
} from "../src/data/schema";
import { validateSeedFiles } from "../src/data/import/validators";

type WorkbookCellValue = string | number | boolean | Date | null;
type AppModule = TipGroup["app_module"];
type PregnancyPhase = TimelineItem["phase"];

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");
const workbookPath = path.join(projectRoot, "workbook", "de grote zwangerschap to do lijst.xlsx");
const seedDir = path.join(projectRoot, "src", "data", "seed");
const sourceWorkbook = "workbook/de grote zwangerschap to do lijst.xlsx";
const sourceSheet = {
  timeline: "TIMELINE",
  tips: "LIJST TIPS",
  purchases: "LIJST AANKOPEN"
} as const;

const expectedCounts = {
  timelineItems: 96,
  timelineWeekMarkers: 51,
  timelineMonthMarkers: 13,
  tipGroups: 9,
  tipItems: 139,
  purchasePhases: 3,
  purchaseItems: 70,
  timelinePurchaseItems: 4
};

const urlPattern = /https?:\/\/[^\s<>"']+/gi;
const knownTypos: Array<[RegExp, string]> = [
  [/\bbabaykamer\b/gi, "babykamer"],
  [/\bbabaybadje\b/gi, "babybadje"],
  [/\bbstek\b/gi, "bestek"],
  [/\bmodermelk\b/gi, "moedermelk"],
  [/\baakoop\b/gi, "aankoop"],
  [/\bvitaminem\b/gi, "vitaminen"],
  [/\bportefuille\b/gi, "portefeuille"],
  [/\bartiekel\b/gi, "artikel"],
  [/\bpyama\b/gi, "pyjama"]
];

const groupModuleByNumber: Record<number, AppModule> = {
  6: "hospital_bag",
  7: "freebies_discounts",
  8: "care_bag",
  9: "birth_plan"
};

const resourcesByKey = new Map<string, ResourceLink>();

function getWorksheet(workbook: ExcelJS.Workbook, name: string): ExcelJS.Worksheet {
  const worksheet = workbook.getWorksheet(name);
  if (!worksheet) {
    throw new Error(`Missing worksheet: ${name}`);
  }
  return worksheet;
}

function resolveCellValue(cell: ExcelJS.Cell): WorkbookCellValue {
  const value = cell.value;

  if (value === null || value === undefined) {
    return null;
  }

  if (value instanceof Date || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  const record = value as unknown as Record<string, unknown>;

  if ("result" in record && record.result !== undefined && record.result !== null) {
    const result = record.result;
    if (result instanceof Date || typeof result === "string" || typeof result === "number" || typeof result === "boolean") {
      return result;
    }
  }

  if (typeof record.text === "string") {
    return record.text;
  }

  if (Array.isArray(record.richText)) {
    return record.richText
      .map((part) => (typeof part === "object" && part !== null && "text" in part ? String(part.text) : ""))
      .join("");
  }

  if (typeof record.hyperlink === "string") {
    return typeof record.text === "string" ? record.text : record.hyperlink;
  }

  return cell.text || null;
}

function cellValue(worksheet: ExcelJS.Worksheet, row: number, column: number | string): WorkbookCellValue {
  return resolveCellValue(worksheet.getCell(row, column));
}

function cellText(worksheet: ExcelJS.Worksheet, row: number, column: number | string): string {
  return valueToText(cellValue(worksheet, row, column));
}

function valueToText(value: WorkbookCellValue): string {
  if (value === null) {
    return "";
  }

  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }

  return String(value).replace(/\u00a0/g, " ").trim();
}

function normalizeWhitespace(text: string): string {
  return text.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

function cleanDisplayText(text: string): string {
  let cleaned = normalizeWhitespace(text);
  for (const [pattern, replacement] of knownTypos) {
    cleaned = cleaned.replace(pattern, replacement);
  }
  return cleaned;
}

function slugify(text: string): string {
  const slug = cleanDisplayText(text)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);

  return slug || "item";
}

function sourceDate(worksheet: ExcelJS.Worksheet, row: number, column: number): string | null {
  const value = cellValue(worksheet, row, column);
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }

  if (typeof value === "number") {
    const epoch = Date.UTC(1899, 11, 30);
    return new Date(epoch + value * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  }

  return null;
}

function normalizePriority(raw: string): TimelineItem["priority"] {
  const value = normalizeWhitespace(raw).toLowerCase();
  if (value === "hoog" || value === "middel" || value === "laag") {
    return value;
  }
  return null;
}

function normalizeStatus(raw: string): TimelineItem["status"] {
  const value = normalizeWhitespace(raw).toLowerCase();
  if (value === "to do") {
    return "to_do";
  }
  if (value === "afgerond") {
    return "afgerond";
  }
  return null;
}

function trimesterForWeek(week: number | null): TimelineItem["trimester"] {
  if (week === null || week < 1 || week > 40) {
    return null;
  }
  if (week <= 12) {
    return 1;
  }
  if (week <= 27) {
    return 2;
  }
  return 3;
}

function phaseForWeek(week: number | null): PregnancyPhase {
  if (week === null || week <= 0) {
    return "voor_zwangerschap";
  }
  if (week <= 40) {
    return "zwangerschap";
  }
  return "postpartum";
}

function lifePhaseFromMarker(marker: string): PregnancyPhase | null {
  const normalized = cleanDisplayText(marker).toLowerCase();
  if (normalized === "eerste levensjaar") {
    return "eerste_levensjaar";
  }
  if (normalized === "tweede levensjaar") {
    return "tweede_levensjaar";
  }
  return null;
}

function inferTimelineCategory(title: string, info: string): string {
  const text = `${title} ${info}`.toLowerCase();
  if (/gynaecoloog|dokter|huisarts|echo|nipt|bloed|vaccin|foliumzuur|tandarts/.test(text)) {
    return "medisch";
  }
  if (/werkgever|verzekering|ziekteverzekering|mutualiteit|\bcm\b|attest|verlof|premie|erkenning|aangifte/.test(text)) {
    return "administratie";
  }
  if (/crèche|creche|kinderdagverblijf|opvang/.test(text)) {
    return "kinderopvang";
  }
  if (/geboortekaart|drukker|suikerbonen|doopsuiker|babyborrel/.test(text)) {
    return "geboortecommunicatie";
  }
  if (/bevallingstas|geboorteplan|kraamhulp|kraamzorg|vroedvrouw|bevallen/.test(text)) {
    return "voorbereiding";
  }
  if (/aankoop|kopen|boeken|apps|tips|roze doos/.test(text)) {
    return "praktisch";
  }
  if (/plant|aarde/.test(text)) {
    return "huis";
  }
  return "algemeen";
}

function domainFromUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "onbekend";
  }
}

function urlsFromText(text: string): string[] {
  return [...text.matchAll(urlPattern)].map((match) => match[0].replace(/[),.;]+$/g, ""));
}

function textWithoutUrls(text: string): string {
  return cleanDisplayText(text.replace(urlPattern, ""));
}

function addResources(options: {
  sourceSheetName: string;
  sourceRow: number;
  sourceColumn: number;
  category: string | null;
  labelContext: string;
  text: string;
}): string[] {
  const urls = urlsFromText(options.text);
  const resourceIds: string[] = [];

  for (const [index, url] of urls.entries()) {
    const key = `${options.sourceSheetName}:${options.sourceRow}:${options.sourceColumn}:${url}`;
    const id = `resource-${slugify(options.sourceSheetName)}-${options.sourceRow}-${options.sourceColumn}-${index + 1}`;
    const fallbackLabel = textWithoutUrls(options.labelContext || options.text) || domainFromUrl(url);

    if (!resourcesByKey.has(key)) {
      resourcesByKey.set(key, {
        id,
        source_sheet: options.sourceSheetName,
        source_row: options.sourceRow,
        label: fallbackLabel,
        url,
        domain: domainFromUrl(url),
        category: options.category,
        verified_at: null
      });
    }

    resourceIds.push(resourcesByKey.get(key)!.id);
  }

  return resourceIds;
}

function resourceIdsFromRowCells(options: {
  worksheet: ExcelJS.Worksheet;
  sourceSheetName: string;
  row: number;
  columns: number[];
  category: string | null;
  labelContext: string;
}): string[] {
  return options.columns.flatMap((column) =>
    addResources({
      sourceSheetName: options.sourceSheetName,
      sourceRow: options.row,
      sourceColumn: column,
      category: options.category,
      labelContext: options.labelContext,
      text: cellText(options.worksheet, options.row, column)
    })
  );
}

function parseTimeline(worksheet: ExcelJS.Worksheet, generatedAt: string): TimelineSeedFile {
  const items: TimelineItem[] = [];
  let currentWeek: number | null = null;
  let currentMonth: number | null = null;
  let currentLifePhase: PregnancyPhase | null = null;
  let weekMarkerCount = 0;
  let monthMarkerCount = 0;

  for (let row = 7; row <= 155; row += 1) {
    const monthMarker = cellText(worksheet, row, 3);
    const monthValue = Number(cellText(worksheet, row, 4));
    const weekLabel = cellText(worksheet, row, 6).toUpperCase();
    const weekValueRaw = cellText(worksheet, row, 7);
    const titleRaw = cellText(worksheet, row, 8);
    const priorityRaw = cellText(worksheet, row, 10);
    const statusRaw = cellText(worksheet, row, 11);
    const infoRaw = cellText(worksheet, row, 12);

    const lifePhase = lifePhaseFromMarker(monthMarker);
    if (lifePhase) {
      currentLifePhase = lifePhase;
      currentWeek = null;
      currentMonth = null;
    } else if (monthMarker.toUpperCase() === "MAAND" && Number.isInteger(monthValue)) {
      currentMonth = monthValue;
      monthMarkerCount += 1;
    }

    if (weekLabel === "WEEK" && weekValueRaw !== "") {
      currentWeek = Number(weekValueRaw);
      currentLifePhase = null;
      weekMarkerCount += 1;
    }

    if (!titleRaw) {
      continue;
    }

    const originalText = normalizeWhitespace(titleRaw);
    const cleanedText = cleanDisplayText(titleRaw);
    const infoNote = infoRaw ? cleanDisplayText(infoRaw) : null;
    const priority = normalizePriority(priorityRaw);
    const timingHint = priority ? null : cleanDisplayText(priorityRaw) || null;
    const category = inferTimelineCategory(cleanedText, infoNote ?? "");
    const phase = currentLifePhase ?? phaseForWeek(currentWeek);
    const resourceIds = resourceIdsFromRowCells({
      worksheet,
      sourceSheetName: sourceSheet.timeline,
      row,
      columns: [8, 12],
      category,
      labelContext: cleanedText
    });

    items.push({
      id: `timeline-${row}-${slugify(cleanedText)}`,
      source_sheet: sourceSheet.timeline,
      source_row: row,
      pregnancy_week: currentLifePhase ? null : currentWeek,
      pregnancy_month: currentLifePhase ? null : currentMonth,
      trimester: currentLifePhase ? null : trimesterForWeek(currentWeek),
      phase,
      source_start_date: sourceDate(worksheet, row, 1),
      source_end_date: sourceDate(worksheet, row, 2),
      title: cleanedText,
      original_text: originalText,
      cleaned_text: cleanedText,
      category,
      priority,
      status: normalizeStatus(statusRaw),
      timing_hint: timingHint,
      info_note: infoNote,
      resource_ids: resourceIds
    });
  }

  return {
    schema_version: seedSchemaVersion,
    generated_at: generatedAt,
    source_workbook: sourceWorkbook,
    items,
    summary: {
      item_count: items.length,
      week_marker_count: weekMarkerCount,
      month_marker_count: monthMarkerCount
    }
  };
}

function parseTimelinePurchases(worksheet: ExcelJS.Worksheet): PurchaseItem[] {
  const items: PurchaseItem[] = [];

  for (let row = 7; row <= 155; row += 1) {
    const titleRaw = cellText(worksheet, row, 14);
    if (!titleRaw) {
      continue;
    }

    const cleanedText = cleanDisplayText(titleRaw);
    const notes = cleanDisplayText(cellText(worksheet, row, 18)) || null;
    const category = "tijdlijn";
    const resourceIds = resourceIdsFromRowCells({
      worksheet,
      sourceSheetName: sourceSheet.timeline,
      row,
      columns: [14, 18],
      category,
      labelContext: cleanedText
    });

    items.push({
      id: `purchase-timeline-${row}-${slugify(cleanedText)}`,
      source_sheet: sourceSheet.timeline,
      source_row: row,
      phase_code: "TIMELINE",
      phase_label: "Tijdlijn",
      category,
      title: cleanedText,
      original_text: normalizeWhitespace(titleRaw),
      cleaned_text: cleanedText,
      priority: normalizePriority(cellText(worksheet, row, 16)),
      status: normalizeStatus(cellText(worksheet, row, 17)),
      notes,
      quantity: null,
      resource_ids: resourceIds
    });
  }

  return items;
}

function parsePurchases(worksheet: ExcelJS.Worksheet, generatedAt: string, timelinePurchases: PurchaseItem[]): PurchasesSeedFile {
  const phases: PurchasePhase[] = [];
  const items: PurchaseItem[] = [];
  let currentPhase: PurchasePhase | null = null;
  let currentCategory: string | null = null;

  for (let row = 5; row <= 88; row += 1) {
    const phaseMarker = cellText(worksheet, row, 2).toLowerCase();
    const phaseCode = cellText(worksheet, row, 3);
    const colE = cellText(worksheet, row, 5);
    const colF = cellText(worksheet, row, 6);
    const colG = cellText(worksheet, row, 7);

    if (phaseMarker === "nr." && phaseCode) {
      currentPhase = {
        id: `purchase-phase-${slugify(phaseCode)}`,
        source_sheet: sourceSheet.purchases,
        source_row: row,
        code: phaseCode,
        title: cleanDisplayText(colE),
        item_ids: []
      };
      phases.push(currentPhase);
      currentCategory = null;
      continue;
    }

    if (!currentPhase || (!colE && !colF && !colG)) {
      continue;
    }

    let titleRaw: string;
    let category: string | null = currentCategory;

    if (currentPhase.code === "A") {
      titleRaw = colF || colE;
      category = null;
    } else if (colE && colF) {
      currentCategory = cleanDisplayText(colE).toLowerCase();
      category = currentCategory;
      titleRaw = colF;
    } else if (colF) {
      titleRaw = colF;
    } else {
      titleRaw = colE;
    }

    if (!titleRaw) {
      continue;
    }

    const cleanedText = cleanDisplayText(titleRaw);
    const resourceIds = resourceIdsFromRowCells({
      worksheet,
      sourceSheetName: sourceSheet.purchases,
      row,
      columns: [5, 6, 7],
      category,
      labelContext: cleanedText
    });

    const item: PurchaseItem = {
      id: `purchase-${row}-${slugify(cleanedText)}`,
      source_sheet: sourceSheet.purchases,
      source_row: row,
      phase_code: currentPhase.code,
      phase_label: currentPhase.title,
      category,
      title: cleanedText,
      original_text: normalizeWhitespace(titleRaw),
      cleaned_text: cleanedText,
      priority: null,
      status: null,
      notes: cleanDisplayText(colG) || null,
      quantity: null,
      resource_ids: resourceIds
    };

    currentPhase.item_ids.push(item.id);
    items.push(item);
  }

  return {
    schema_version: seedSchemaVersion,
    generated_at: generatedAt,
    source_workbook: sourceWorkbook,
    phases,
    items,
    timeline_items: timelinePurchases,
    summary: {
      phase_count: phases.length,
      item_count: items.length,
      timeline_item_count: timelinePurchases.length
    }
  };
}

function groupModule(groupNumber: number): AppModule {
  return groupModuleByNumber[groupNumber] ?? "general_tips";
}

function rowTexts(worksheet: ExcelJS.Worksheet, row: number, columns: number[]): string[] {
  return columns.map((column) => cellText(worksheet, row, column));
}

function withoutUrlCells(cells: string[]): string[] {
  return cells.map(textWithoutUrls).filter(Boolean);
}

function firstUrl(cells: string[]): string | null {
  for (const cell of cells) {
    const [url] = urlsFromText(cell);
    if (url) {
      return url;
    }
  }
  return null;
}

function parseTipItemFromRow(options: {
  worksheet: ExcelJS.Worksheet;
  row: number;
  group: TipGroup;
  currentCategory: string | null;
}): { item: TipItem; nextCategory: string | null } | null {
  const cells = rowTexts(options.worksheet, options.row, [5, 6, 7, 8, 9]);
  if (!cells.some(Boolean)) {
    return null;
  }

  const [colE, colF, colG, colH, colI] = cells;
  const nonUrlCells = withoutUrlCells(cells);
  let nextCategory = options.currentCategory;
  let category: string | null = options.currentCategory;
  let titleRaw: string;
  let bodyParts: string[];
  let resourceType: string | null = null;

  if (options.group.group_nr === 6) {
    if (colE && colF) {
      nextCategory = cleanDisplayText(colE).toLowerCase();
      category = nextCategory;
      titleRaw = colF;
    } else {
      titleRaw = colF || colE;
    }
    bodyParts = [colG, colH, colI].map(textWithoutUrls).filter(Boolean);
  } else if (options.group.group_nr === 7) {
    if (colE && colF) {
      nextCategory = cleanDisplayText(colE).toLowerCase();
      category = nextCategory;
      titleRaw = colF;
      bodyParts = [colG, colI].map(textWithoutUrls).filter(Boolean);
    } else if (colE && !colF) {
      nextCategory = cleanDisplayText(colE).toLowerCase();
      category = nextCategory;
      titleRaw = colE;
      bodyParts = [colG, colI].map(textWithoutUrls).filter(Boolean);
    } else {
      titleRaw = colF || nonUrlCells[0] || firstUrl(cells) || "Link";
      bodyParts = [colG, colI].map(textWithoutUrls).filter(Boolean);
    }
    resourceType = firstUrl(cells) ? "link" : "korting";
  } else if (options.group.group_nr === 8) {
    if (colE && colF && /^INDIEN\b/i.test(colE)) {
      nextCategory = cleanDisplayText(colE).toLowerCase();
      category = nextCategory;
      titleRaw = colF;
      bodyParts = [colG, colH, colI].map(textWithoutUrls).filter(Boolean);
    } else {
      titleRaw = colF || colE;
      bodyParts = [colF && colE ? colF : "", colG, colH, colI].map(textWithoutUrls).filter(Boolean);
    }
  } else if (options.group.group_nr === 9) {
    if (colE && colF) {
      nextCategory = cleanDisplayText(colE).toLowerCase();
      category = nextCategory;
      titleRaw = colF;
    } else {
      titleRaw = colF || colE;
    }
    bodyParts = [colG, colH, colI].map(textWithoutUrls).filter(Boolean);
    resourceType = "vraag";
  } else if (options.group.group_nr === 3) {
    titleRaw = colE || colF || firstUrl(cells) || "Tip";
    resourceType = colF && !urlsFromText(colF).length ? cleanDisplayText(colF).toLowerCase() : firstUrl(cells) ? "link" : null;
    bodyParts = [colG, colH, colI].map(textWithoutUrls).filter(Boolean);
  } else {
    titleRaw = nonUrlCells[0] || firstUrl(cells) || "Tip";
    bodyParts = nonUrlCells.slice(1);
    resourceType = firstUrl(cells) ? "link" : null;
  }

  const cleanedTitle = cleanDisplayText(titleRaw);
  const originalText = normalizeWhitespace(cells.filter(Boolean).join(" | "));
  const cleanedText = cleanDisplayText(originalText);
  const body = bodyParts.length ? cleanDisplayText(bodyParts.join(" | ")) : null;
  const resourceIds = resourceIdsFromRowCells({
    worksheet: options.worksheet,
    sourceSheetName: sourceSheet.tips,
    row: options.row,
    columns: [5, 6, 7, 8, 9],
    category,
    labelContext: cleanedTitle
  });
  const url = firstUrl(cells);
  const tags = [options.group.app_module, category].filter((tag): tag is string => Boolean(tag)).map(slugify);

  return {
    item: {
      id: `tip-${options.group.group_nr}-${options.row}-${slugify(cleanedTitle)}`,
      source_sheet: sourceSheet.tips,
      source_row: options.row,
      group_nr: options.group.group_nr,
      group_title: options.group.title,
      app_module: options.group.app_module,
      category,
      title: cleanedTitle,
      body,
      original_text: originalText,
      cleaned_text: cleanedText,
      resource_type: resourceType,
      url,
      tags,
      favorite: false,
      resource_ids: resourceIds
    },
    nextCategory
  };
}

function parseTips(worksheet: ExcelJS.Worksheet, generatedAt: string): TipsSeedFile {
  const groupStarts: TipGroup[] = [];
  const items: TipItem[] = [];

  for (let row = 1; row <= 174; row += 1) {
    const marker = cellText(worksheet, row, 2).toLowerCase();
    const groupNumber = Number(cellText(worksheet, row, 3));
    const title = cellText(worksheet, row, 5);

    if (marker === "nr." && Number.isInteger(groupNumber)) {
      groupStarts.push({
        id: `tip-group-${groupNumber}-${slugify(title)}`,
        source_sheet: sourceSheet.tips,
        source_row: row,
        group_nr: groupNumber,
        title: cleanDisplayText(title),
        app_module: groupModule(groupNumber),
        item_ids: []
      });
    }
  }

  for (const [index, group] of groupStarts.entries()) {
    const nextGroup = groupStarts[index + 1];
    const endRow = nextGroup ? nextGroup.source_row - 1 : 174;
    let currentCategory: string | null = null;

    for (let row = group.source_row + 1; row <= endRow; row += 1) {
      const parsed = parseTipItemFromRow({ worksheet, row, group, currentCategory });
      if (!parsed) {
        continue;
      }

      currentCategory = parsed.nextCategory;
      group.item_ids.push(parsed.item.id);
      items.push(parsed.item);
    }
  }

  return {
    schema_version: seedSchemaVersion,
    generated_at: generatedAt,
    source_workbook: sourceWorkbook,
    groups: groupStarts,
    items,
    summary: {
      group_count: groupStarts.length,
      item_count: items.length
    }
  };
}

function resourcesSeed(generatedAt: string): ResourcesSeedFile {
  const items = [...resourcesByKey.values()].sort((a, b) => {
    const bySheet = a.source_sheet.localeCompare(b.source_sheet);
    if (bySheet !== 0) {
      return bySheet;
    }
    return a.source_row - b.source_row || a.id.localeCompare(b.id);
  });

  return {
    schema_version: seedSchemaVersion,
    generated_at: generatedAt,
    source_workbook: sourceWorkbook,
    items,
    summary: {
      item_count: items.length
    }
  };
}

function assertCounts(seedFiles: {
  timeline: TimelineSeedFile;
  tips: TipsSeedFile;
  purchases: PurchasesSeedFile;
}) {
  const mismatches = [
    ["timeline items", seedFiles.timeline.summary.item_count, expectedCounts.timelineItems],
    ["timeline week markers", seedFiles.timeline.summary.week_marker_count, expectedCounts.timelineWeekMarkers],
    ["timeline month markers", seedFiles.timeline.summary.month_marker_count, expectedCounts.timelineMonthMarkers],
    ["tip groups", seedFiles.tips.summary.group_count, expectedCounts.tipGroups],
    ["tip items", seedFiles.tips.summary.item_count, expectedCounts.tipItems],
    ["purchase phases", seedFiles.purchases.summary.phase_count, expectedCounts.purchasePhases],
    ["purchase items", seedFiles.purchases.summary.item_count, expectedCounts.purchaseItems],
    ["timeline purchase items", seedFiles.purchases.summary.timeline_item_count, expectedCounts.timelinePurchaseItems]
  ].filter(([, actual, expected]) => actual !== expected);

  if (mismatches.length > 0) {
    throw new Error(
      `Workbook import count mismatch:\n${mismatches.map(([label, actual, expected]) => `- ${label}: ${actual} != ${expected}`).join("\n")}`
    );
  }
}

async function writeJson(fileName: string, data: unknown) {
  await fs.mkdir(seedDir, { recursive: true });
  await fs.writeFile(path.join(seedDir, fileName), `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

async function main() {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(workbookPath);

  const generatedAt = new Date().toISOString();
  const timelineWorksheet = getWorksheet(workbook, sourceSheet.timeline);
  const tipsWorksheet = getWorksheet(workbook, sourceSheet.tips);
  const purchasesWorksheet = getWorksheet(workbook, sourceSheet.purchases);

  resourcesByKey.clear();

  const timeline = parseTimeline(timelineWorksheet, generatedAt);
  const timelinePurchases = parseTimelinePurchases(timelineWorksheet);
  const tips = parseTips(tipsWorksheet, generatedAt);
  const purchases = parsePurchases(purchasesWorksheet, generatedAt, timelinePurchases);
  const resources = resourcesSeed(generatedAt);

  const validated = validateSeedFiles({ timeline, purchases, tips, resources });
  assertCounts(validated);

  await writeJson("timeline.json", validated.timeline);
  await writeJson("purchases.json", validated.purchases);
  await writeJson("tips.json", validated.tips);
  await writeJson("resources.json", validated.resources);

  console.log(
    [
      "Workbook import complete",
      `timeline_items=${validated.timeline.summary.item_count}`,
      `purchase_items=${validated.purchases.summary.item_count}`,
      `timeline_purchase_items=${validated.purchases.summary.timeline_item_count}`,
      `tip_groups=${validated.tips.summary.group_count}`,
      `tip_items=${validated.tips.summary.item_count}`,
      `resource_links=${validated.resources.summary.item_count}`
    ].join("\n")
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
