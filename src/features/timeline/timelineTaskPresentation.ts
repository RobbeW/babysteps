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
  const sourceNote = item.info_note ? cleanTaskTitle(item.info_note) : null;
  const preparationNote = preparationNoteForTask(item);
  const notes = [sourceNote, preparationNote].filter((note): note is string => Boolean(note));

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
    note: notes.length > 0 ? notes.join(" ") : null
  };
}
