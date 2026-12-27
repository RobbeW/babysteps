import { conditionalTaskIds, isBirthTask, type TimelineItemView } from "@/db/repositories";

const tipReferencePattern = /\s*\(?\s*zie\s+lijst\s+tips\s+nr\.?\s*(\d+)\s*\)?/i;

const categoryLabels: Record<string, string> = {
  administratie: "Administratie",
  algemeen: "Algemeen",
  geboortecommunicatie: "Geboorte",
  huis: "Thuis",
  kinderopvang: "Kinderopvang",
  medisch: "Medisch",
  praktisch: "Praktisch",
  voorbereiding: "Voorbereiding"
};

const abbreviations: Array<[RegExp, string]> = [
  [/\bnipt\b/gi, "NIPT"],
  [/\bcm\b/gi, "CM"],
  [/\bid\b/gi, "ID"],
  [/\bone\b/gi, "ONE"],
  [/\bk&g\b/gi, "K&G"],
  [/\bhcg\b/gi, "hCG"],
  [/\bgent\b/gi, "Gent"],
  [/\bkind en gezin\b/gi, "Kind en Gezin"]
];

export type NotePart = string | { href: string; label: string };

const noteLinkPattern = /https?:\/\/[^\s)"]+|\bkidslife\.be\b/g;

function noteLink(url: string): NotePart {
  if (!url.startsWith("http")) return { href: `https://${url}`, label: url };
  return { href: url, label: linkLabel(url) };
}

export function linkLabel(url: string): string {
  try {
    return `Bekijk op ${new URL(url).hostname.replace(/^www\./, "")}`;
  } catch {
    return url;
  }
}

// URLs are set aside while the sentence is tidied, so the href stays exactly as written.
function formatNote(note: string): NotePart[] {
  const urls: string[] = [];
  const masked = note.replace(noteLinkPattern, (url) => `§${urls.push(url) - 1}§`);
  return cleanTaskTitle(masked)
    .split(/§(\d+)§/)
    .map((part, index) => (index % 2 ? noteLink(urls[Number(part)]) : part))
    .filter((part) => part !== "");
}

export function formatWorkbookSentence(text: string): string {
  let cleaned = text.replace(/\s+/g, " ").trim().replace(/\s+:/g, ":");

  for (const [pattern, replacement] of abbreviations) {
    cleaned = cleaned.replace(pattern, replacement);
  }

  return cleaned ? `${cleaned.charAt(0).toLocaleUpperCase("nl-BE")}${cleaned.slice(1)}` : text;
}

function cleanTaskTitle(title: string): string {
  const withoutTipReference = title.replace(tipReferencePattern, "").trim().replace(/:$/, "");
  return formatWorkbookSentence(withoutTipReference);
}

const preparationTaskIds = new Set([
  "timeline-13-afspraak-dokter-om-bloed-te-testen",
  "timeline-65-laten-testen-op-zwangerschapsdiabetes"
]);

function preparationNoteForTask(item: TimelineItemView): string | null {
  if (preparationTaskIds.has(item.id)) {
    return "Voorbereiding: vraag bij arts of labo of je nuchter moet zijn. Indien ja: meestal 8-12 uur vooraf niet eten; water mag meestal wel. Volg altijd hun instructies.";
  }

  return null;
}

const topicNames = new Map([
  ["interessante boeken, apps", "Boeken en apps"],
  ["kraamhulp -> vroedvrouw", "Kraamhulp en vroedvrouw"],
  ["gratis baby spullen + kortingen", "Gratis babyspullen en kortingen"]
]);

export function formatTipGroupTitle(title: string): string {
  const cleaned = title.replace(/\s+/g, " ").trim().toLocaleLowerCase("nl-BE");
  return topicNames.get(cleaned) ?? formatWorkbookSentence(cleaned);
}

export function getRelatedTipNumber(text: string): number | null {
  const match = text.match(tipReferencePattern);
  return match?.[1] ? Number(match[1]) : null;
}

export function getTimelineTaskPresentation(
  item: TimelineItemView,
  options?: { currentWeek?: number | null; relatedTipTitle?: string | null }
) {
  const currentWeek = options?.currentWeek ?? null;
  const relatedTipNumber = getRelatedTipNumber(item.title);
  const categoryLabel = categoryLabels[item.category] ?? cleanTaskTitle(item.category);
  const tipTitle = options?.relatedTipTitle ? formatTipGroupTitle(options.relatedTipTitle) : null;
  const noteParts: NotePart[] = item.info_note ? formatNote(item.info_note) : [];
  const preparationNote = preparationNoteForTask(item);
  if (preparationNote) noteParts.push(noteParts.length > 0 ? ` ${preparationNote}` : preparationNote);

  let timingLabel = item.pregnancy_week === null ? "Niet aan een week gekoppeld" : `Rond week ${item.pregnancy_week}`;
  if (item.pregnancy_week !== null && currentWeek !== null) {
    const weekDelta = item.pregnancy_week - currentWeek;
    if (weekDelta < 0) {
      timingLabel = `Nog open sinds week ${item.pregnancy_week}`;
    } else if (weekDelta === 0) {
      timingLabel = `Past bij week ${item.pregnancy_week}`;
    } else if (weekDelta === 1) {
      timingLabel = "Volgende week";
    } else if (weekDelta <= 4) {
      timingLabel = `Over ${weekDelta} weken`;
    }
  }

  if (isBirthTask(item)) {
    timingLabel = "Rond de geboorte";
  }
  const isConditional = conditionalTaskIds.has(item.id);
  if (isConditional) {
    timingLabel = "Alleen als je zorgverlener dit voorstelt";
  }

  return {
    priority: isConditional ? null : item.priority,
    title: cleanTaskTitle(item.title),
    categoryLabel,
    timingLabel,
    tipTitle,
    relatedTipNumber,
    noteParts
  };
}
