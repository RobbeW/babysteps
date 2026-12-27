import { RepositorySection } from "@/components/RepositorySection";
import { useRepositoryRefresh } from "@/db/useRepositoryRefresh";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Baby,
  BriefcaseMedical,
  CheckCircle2,
  ClipboardList,
  Copy,
  Gift,
  Lightbulb,
  ShoppingBag,
  type LucideIcon
} from "lucide-react";
import { Link, useLocation, useNavigationType, useOutletContext, useSearchParams } from "react-router-dom";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { tipCopy } from "@/data/copy";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  getBirthPlanAnswerMap,
  getProfileProgress,
  getPurchaseItems,
  getPurchasePhases,
  getPurchaseProgress,
  getTipGroups,
  getTipItemsByModule,
  setPurchaseItemBought,
  setTipItemCompleted,
  type BirthPlanAnswerMap,
  type PurchaseItemView,
  type PurchaseProgress,
  type TipItemView
} from "@/db/repositories";
import { formatTipGroupTitle, formatWorkbookSentence, getRelatedTipNumber } from "@/features/timeline/timelineTaskPresentation";
import type { AnswerStatus, BirthPlanSession } from "./useBirthPlanAnswers";
import { isBirthPhase, type PregnancyProgress } from "@/lib/pregnancyDates";
import { cn } from "@/lib/utils";

const purchaseTopics = new Map(getTipGroups().map((group) => [group.group_nr, group]));
const birthPlanStageTitles: Record<string, string> = {
  "voor bevalling": "Voor de bevalling",
  bevalling: "Tijdens de bevalling",
  "na bevalling": "Na de bevalling"
};

type CategoryGroup<T> = {
  key: string;
  title: string;
  items: T[];
};

type ProgressStats = {
  total: number;
  completed: number;
  percentage: number;
};

const listTabs: Record<string, string> = {
  aankopen: "purchases",
  bevallingstas: "hospital-bag",
  verzorgingstas: "care-bag",
  geboorteplan: "birth-plan"
};

async function readLists() {
  const [nextPurchaseItems, nextPurchaseProgress, nextHospitalBag, nextCareBag, nextBirthPlan, nextFreebies, nextAnswers, nextProfile] =
    await Promise.all([
      getPurchaseItems(),
      getPurchaseProgress(),
      getTipItemsByModule("hospital_bag"),
      getTipItemsByModule("care_bag"),
      getTipItemsByModule("birth_plan"),
      getTipItemsByModule("freebies_discounts"),
      getBirthPlanAnswerMap(),
      getProfileProgress()
    ]);
  return { nextPurchaseItems, nextPurchaseProgress, nextHospitalBag, nextCareBag, nextBirthPlan, nextFreebies, nextAnswers, nextProfile };
}

export function ListsScreen() {
  const [purchaseItems, setPurchaseItems] = useState<PurchaseItemView[]>([]);
  const [purchaseProgress, setPurchaseProgress] = useState<PurchaseProgress | null>(null);
  const [hospitalBagItems, setHospitalBagItems] = useState<TipItemView[]>([]);
  const [careBagItems, setCareBagItems] = useState<TipItemView[]>([]);
  const [birthPlanItems, setBirthPlanItems] = useState<TipItemView[]>([]);
  const [freebieItems, setFreebieItems] = useState<TipItemView[]>([]);
  const [profile, setProfile] = useState<PregnancyProgress | null>(null);
  const { answers: birthPlanAnswers, lastSaved, setStored, statuses, updateAnswer } = useOutletContext<BirthPlanSession>();
  const hasFailedAnswer = Object.values(statuses).includes("failed");
  const phases = getPurchasePhases();

  const applyLists = useCallback((data: Awaited<ReturnType<typeof readLists>>) => {
    setPurchaseItems(data.nextPurchaseItems);
    setPurchaseProgress(data.nextPurchaseProgress);
    setHospitalBagItems(data.nextHospitalBag);
    setCareBagItems(data.nextCareBag);
    setBirthPlanItems(data.nextBirthPlan);
    setFreebieItems(data.nextFreebies);
    setStored(data.nextAnswers);
    setProfile(data.nextProfile);
  }, [setStored]);
  const source = useRepositoryRefresh(readLists, applyLists);

  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigationType = useNavigationType();
  // Back and forward restore their own scroll position; a first load still jumps.
  const [isReturn] = useState(() => navigationType === "POP" && location.key !== "default");
  const [fallbackTab] = useState(() => (hasFailedAnswer ? "birth-plan" : "purchases"));
  const requested = searchParams.get("vraag");
  const question = birthPlanItems.some((item) => item.id === requested) ? requested : null;
  const tab = question ? "birth-plan" : listTabs[searchParams.get("lijst") ?? ""] ?? fallbackTab;
  const revealed = useRef<string | null>(null);

  useEffect(() => {
    if (isReturn || !question || !source.hasData || revealed.current === question) return;
    const frame = requestAnimationFrame(() => {
      const field = document.getElementById(`${question}-answer`);
      if (!field) return;
      revealed.current = question;
      field.scrollIntoView({ block: "center", behavior: "instant" });
      field.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [isReturn, question, source.hasData]);

  function selectTab(value: string) {
    const next = new URLSearchParams(searchParams);
    next.set("lijst", Object.keys(listTabs).find((key) => listTabs[key] === value) ?? "aankopen");
    next.delete("vraag");
    setSearchParams(next, { replace: true });
  }

  async function togglePurchaseItem(itemId: string, bought: boolean) {
    await source.save(() => setPurchaseItemBought(itemId, bought));
  }

  async function toggleChecklistItem(itemId: string, completed: boolean) {
    await source.save(() => setTipItemCompleted(itemId, completed));
  }

  const purchaseStats = progressFromNumbers(purchaseProgress?.bought ?? 0, purchaseProgress?.total ?? 0);
  const hospitalStats = progressFromTips(hospitalBagItems);
  const careStats = progressFromTips(careBagItems);
  const birthPlanStats = progressFromAnswers(birthPlanItems, birthPlanAnswers);

  return (
    <RepositorySection source={source} title="Lijsten">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-normal">Lijsten</h1>
        <p className="text-sm text-foreground">Aankopen, tassen en geboorteplan.</p>
      </header>

      <Tabs value={tab} onValueChange={selectTab} className="space-y-4">
        <TabsList className="grid h-auto w-full grid-cols-2 gap-2 bg-transparent p-0 text-foreground">
          <SummaryCard value="purchases" title="Aankopen" stats={purchaseStats} label="gekocht" />
          <SummaryCard value="hospital-bag" title="Bevallingstas" stats={hospitalStats} label="klaar" />
          <SummaryCard value="care-bag" title="Verzorgingstas" stats={careStats} label="klaar" />
          <SummaryCard value="birth-plan" title="Geboorteplan" stats={birthPlanStats} label="ingevuld" />
        </TabsList>

        <TabsContent value="purchases" className="space-y-4">
          <PurchasePlanner
            items={purchaseItems}
            phases={phases}
            progress={purchaseProgress}
            profile={profile}
            freebieItems={freebieItems}
            onToggle={togglePurchaseItem}
          />
        </TabsContent>

        <TabsContent value="hospital-bag" className="space-y-4">
          <TipChecklist
            icon={BriefcaseMedical}
            title="Bevallingstas"
            items={hospitalBagItems}
            emptyText="Nog geen items voor de bevallingstas."
            onToggle={toggleChecklistItem}
          />
        </TabsContent>

        <TabsContent value="care-bag" className="space-y-4">
          <TipChecklist
            icon={Baby}
            title="Verzorgingstas"
            items={careBagItems}
            emptyText="Nog geen items voor de verzorgingstas."
            onToggle={toggleChecklistItem}
          />
        </TabsContent>

        <TabsContent value="birth-plan" className="space-y-4">
          <BirthPlanBuilder
            items={birthPlanItems}
            answers={birthPlanAnswers}
            stats={birthPlanStats}
            onChangeAnswer={updateAnswer}
            statuses={statuses}
            lastSaved={lastSaved}
          />
        </TabsContent>
      </Tabs>
    </RepositorySection>
  );
}

function SummaryCard({
  value,
  title,
  stats,
  label
}: {
  value: string;
  title: string;
  stats: ProgressStats;
  label: string;
}) {
  return (
    <TabsTrigger
      value={value}
      className="h-auto min-h-11 w-full flex-wrap content-center justify-between gap-x-1 whitespace-normal rounded-md border bg-card px-2 py-1 text-left text-card-foreground data-[state=active]:bg-background"
    >
      <span className="min-w-0 [overflow-wrap:anywhere] text-[13px] font-medium leading-5">{title}</span>
      <span className="text-sm font-semibold leading-5">
        {stats.completed}/{stats.total || 0}
        <span className="sr-only"> {label}</span>
      </span>
    </TabsTrigger>
  );
}

function PurchasePlanner({
  items,
  phases,
  progress,
  profile,
  freebieItems,
  onToggle
}: {
  items: PurchaseItemView[];
  phases: ReturnType<typeof getPurchasePhases>;
  progress: PurchaseProgress | null;
  profile: PregnancyProgress | null;
  freebieItems: TipItemView[];
  onToggle: (itemId: string, bought: boolean) => Promise<void>;
}) {
  const visibleItems = items.filter((item) => !item.hidden);
  const phasesWithItems = phases
    .map((phase) => ({
      phase,
      items: visibleItems.filter((item) => item.phase_code === phase.code)
    }))
    .filter((phaseGroup) => phaseGroup.items.length > 0);
  // Phase codes from the workbook: A before, B during, C after the pregnancy. Chosen once per visit.
  const [defaultPhases] = useState(() => {
    const stage = !profile ? null : isBirthPhase(profile) ? "C" : profile.is_before_pregnancy ? "A" : "B";
    const match = phasesWithItems.find(({ phase }) => phase.code === stage)
      ?? phasesWithItems.find((group) => group.items.some((item) => !item.bought));
    return match ? [match.phase.code] : [];
  });

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle>Aankopen</CardTitle>
              <CardDescription>
                {progress?.total == null
                  ? `${progress?.bought ?? 0} van … gekocht`
                  : `${progress.bought} van ${progress.total} gekocht`}
              </CardDescription>
            </div>
            <ShoppingBag className="h-5 w-5 text-primary" aria-hidden="true" />
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <Progress aria-label="Gekochte artikelen" value={progress?.completion_percentage ?? 0} />
        </CardContent>
      </Card>

      {visibleItems.length === 0 && <p>Er zijn geen aankopen.</p>}
      <Accordion type="multiple" defaultValue={defaultPhases} className="space-y-3">
        {phasesWithItems.map(({ phase, items: phaseItems }) => (
          <AccordionItem key={phase.id} value={phase.code} className="rounded-md border bg-card px-3">
            <AccordionTrigger>
              <span>
                {formatTipGroupTitle(phase.title)}
                <span className="ml-2 text-xs font-normal text-muted-foreground">
                  {phaseItems.length === 1 ? "1 item" : `${phaseItems.length} items`}
                </span>
              </span>
            </AccordionTrigger>
            <AccordionContent className="space-y-4">
              {groupByCategory(phaseItems, "Basis").map((group) => (
                <ChecklistCategory key={group.key} title={group.title} count={group.items.length} heading="h4">
                  {group.items.map((item) => (
                    <PurchaseChecklistItem key={item.id} item={item} onToggle={onToggle} />
                  ))}
                </ChecklistCategory>
              ))}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>

      {freebieItems.length > 0 && (
        <Link
          to="/tips?groep=7"
          className="inline-flex min-h-11 items-center gap-2 rounded-sm text-sm underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <Gift className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          Gratis babyspullen en kortingen
        </Link>
      )}
    </>
  );
}

function PurchaseChecklistItem({
  item,
  onToggle
}: {
  item: PurchaseItemView;
  onToggle: (itemId: string, bought: boolean) => Promise<void>;
}) {
  const relatedTipNumber = item.notes ? getRelatedTipNumber(item.notes) : null;
  const topic = relatedTipNumber ? purchaseTopics.get(relatedTipNumber) : null;

  return (
    <article className="rounded-md border bg-background p-3 text-sm transition-[background-color,border-color,color,box-shadow,transform] duration-200 ease-out">
      <div className="flex items-start gap-3">
        <Checkbox
          id={item.id}
          checked={item.bought}
          aria-label={formatWorkbookSentence(item.title)}
          onCheckedChange={(checked) => void onToggle(item.id, checked === true)}
        />
        <div className="min-w-0 flex-1 space-y-2">
          <div className={cn("font-medium leading-5 text-foreground [overflow-wrap:anywhere]", item.bought && "line-through")}>
            {formatWorkbookSentence(item.title)}
          </div>
          <div className="flex flex-wrap gap-2">
            {item.quantity != null ? (
              <span className="text-sm">{item.quantity === 1 ? "1 stuk" : `${item.quantity} stuks`}</span>
            ) : null}
            {topic && topic.item_ids.length > 0 ? (
              <Button asChild variant="ghost" size="sm" className="max-w-full px-2 text-left">
                <Link to={`/tips?groep=${relatedTipNumber}`}>
                  <Lightbulb className="h-4 w-4" aria-hidden="true" />
                  Bekijk tips over {formatTipGroupTitle(topic.title).toLocaleLowerCase("nl-BE")}
                </Link>
              </Button>
            ) : item.notes && !relatedTipNumber ? (
              <span className="text-sm [overflow-wrap:anywhere]">{formatWorkbookSentence(item.notes)}</span>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}

function repeatedTitles(items: TipItemView[]) {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const item of items) {
    if (seen.has(item.title)) repeated.add(item.title);
    seen.add(item.title);
  }
  return repeated;
}

function TipChecklist({
  icon: Icon,
  title,
  items,
  emptyText,
  onToggle
}: {
  icon: LucideIcon;
  title: string;
  items: TipItemView[];
  emptyText: string;
  onToggle: (itemId: string, completed: boolean) => Promise<void>;
}) {
  const stats = progressFromTips(items);
  const repeated = repeatedTitles(items);

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle>{title}</CardTitle>
              <CardDescription>
                {stats.completed} van {stats.total} klaar.
              </CardDescription>
            </div>
            <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
          </div>
        </CardHeader>
        <CardContent>
          <Progress aria-label={`Afgevinkt in ${title}`} value={stats.percentage} />
        </CardContent>
      </Card>

      {items.length === 0 ? (
        <div className="rounded-md border bg-card p-4 text-sm text-muted-foreground">{emptyText}</div>
      ) : (
        <div className="motion-list space-y-4">
          {groupByCategory(items, "Basis").map((group) => (
            <ChecklistCategory key={group.key} title={group.title} count={group.items.length}>
              {group.items.map((item) => (
                <TipChecklistItem
                  key={item.id}
                  item={item}
                  category={repeated.has(item.title) ? group.title : undefined}
                  onToggle={onToggle}
                />
              ))}
            </ChecklistCategory>
          ))}
        </div>
      )}
    </>
  );
}

function TipChecklistItem({
  item,
  category,
  onToggle
}: {
  item: TipItemView;
  category?: string;
  onToggle: (itemId: string, completed: boolean) => Promise<void>;
}) {
  const presentation = getTipChecklistPresentation(item);

  return (
    <article className="rounded-md border bg-background p-3 text-sm transition-[background-color,border-color,color,box-shadow,transform] duration-200 ease-out">
      <div className="flex items-start gap-3">
        <Checkbox
          id={item.id}
          checked={item.completed}
          aria-label={category ? `${presentation.title}, ${category}` : presentation.title}
          onCheckedChange={(checked) => void onToggle(item.id, checked === true)}
        />
        <div className="min-w-0 flex-1 space-y-1">
          <div className={cn("font-medium leading-5 text-foreground", item.completed && "line-through")}>
            {presentation.title}
          </div>
          {presentation.body ? <p className="text-sm leading-5 text-foreground">{presentation.body}</p> : null}
        </div>
      </div>
    </article>
  );
}

function BirthPlanBuilder({
  items,
  answers,
  stats,
  onChangeAnswer,
  statuses,
  lastSaved
}: {
  items: TipItemView[];
  answers: BirthPlanAnswerMap;
  stats: ProgressStats;
  onChangeAnswer: (questionId: string, answer: string) => void;
  statuses: Record<string, AnswerStatus>;
  lastSaved: string | null;
}) {
  const repeated = useMemo(() => repeatedTitles(items), [items]);
  const groupedItems = useMemo(
    () => groupByCategory(items, "Algemeen").map((group) => ({
      ...group,
      title: birthPlanStageTitles[group.key] ?? group.title
    })),
    [items]
  );
  const [copyResult, setCopyResult] = useState<{ status: "success" | "failed"; text: string } | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const request = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const birthPlanText = useMemo(
    () =>
        groupedItems
          .map((group) => [
            group.title,
            ...group.items.map((item) => {
              const answer = answers[item.id]?.trim();
              return `${formatWorkbookSentence(item.title)}\n${answer || ""}`;
            })
          ].join("\n\n"))
        .join("\n\n"),
    [answers, groupedItems]
  );
  const copyStatus = copyResult?.text === birthPlanText ? copyResult.status : null;

  useLayoutEffect(() => {
    return () => {
      request.current += 1;
      window.clearTimeout(timer.current);
    };
  }, [birthPlanText]);

  function resetCopy() {
    request.current += 1;
    window.clearTimeout(timer.current);
    setConfirmed(false);
    setCopyResult(null);
  }

  async function copyBirthPlan() {
    if (!birthPlanText.trim()) return;
    resetCopy();
    const currentRequest = request.current;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(birthPlanText);
      if (request.current !== currentRequest) return;
      setCopyResult({ status: "success", text: birthPlanText });
      setConfirmed(true);
      timer.current = window.setTimeout(() => setConfirmed(false), 1800);
    } catch {
      if (request.current === currentRequest) setCopyResult({ status: "failed", text: birthPlanText });
    }
  }

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle>Geboorteplan</CardTitle>
              <CardDescription>
                {stats.total === 1
                  ? `${stats.completed} van 1 vraag ingevuld.`
                  : `${stats.completed} van ${stats.total} vragen ingevuld.`}
              </CardDescription>
            </div>
            <ClipboardList className="h-5 w-5 text-primary" aria-hidden="true" />
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <Progress aria-label="Ingevulde vragen in het geboorteplan" value={stats.percentage} />
          <Button type="button" variant="outline" className="w-full" disabled={!items.length} onClick={() => void copyBirthPlan()}>
            {confirmed && copyStatus === "success" ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            {confirmed && copyStatus === "success" ? "Gekopieerd" : stats.completed === 0 ? "Kopieer de vragen" : "Kopieer mijn geboorteplan"}
          </Button>
          <p className="text-sm text-muted-foreground">Je kopieert alle vragen en je antwoorden.</p>
          <p role="status" className="text-sm">
            {copyStatus === "success" && "Geboorteplan gekopieerd."}
            {copyStatus === "failed" && "Kopiëren lukt niet. Selecteer de tekst en kopieer die zelf."}
          </p>
          {copyStatus === "failed" && (
            <label className="block space-y-2 text-sm">
              <span>Tekst om te kopiëren</span>
              <textarea
                readOnly
                value={birthPlanText}
                rows={6}
                className="w-full resize-y rounded-md border border-primary bg-background px-3 py-2 text-base focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2"
              />
            </label>
          )}
        </CardContent>
      </Card>

      {items.length === 0 ? (
        <div className="rounded-md border bg-card p-4 text-sm text-muted-foreground">Nog geen geboorteplanvragen.</div>
      ) : (
        <Accordion
          key={groupedItems.map((group) => group.key).join("|")}
          type="multiple"
          defaultValue={groupedItems.map((group) => group.key)}
          className="space-y-3"
        >
          {groupedItems.map((group) => (
            <AccordionItem key={group.key} value={group.key} className="rounded-md border bg-card px-3">
              <AccordionTrigger>
                <span>
                  {group.title}
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    {group.items.length === 1 ? "1 vraag" : `${group.items.length} vragen`}
                  </span>
                </span>
              </AccordionTrigger>
              <AccordionContent className="space-y-3">
                {group.items.map((item) => (
                  <BirthPlanQuestion
                    key={item.id}
                    item={item}
                    stage={repeated.has(item.title) ? group.title : undefined}
                    answer={answers[item.id] ?? ""}
                    onChangeAnswer={(id, answer) => {
                      resetCopy();
                      onChangeAnswer(id, answer);
                    }}
                    status={statuses[item.id]}
                    showSaved={lastSaved === item.id}
                  />
                ))}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}
    </>
  );
}

function BirthPlanQuestion({
  item,
  stage,
  answer,
  onChangeAnswer,
  status,
  showSaved
}: {
  item: TipItemView;
  stage?: string;
  answer: string;
  onChangeAnswer: (questionId: string, answer: string) => void;
  status?: AnswerStatus;
  showSaved: boolean;
}) {
  const question = formatWorkbookSentence(item.title);
  const textareaId = `${item.id}-answer`;
  const statusId = `${textareaId}-status`;
  const field = useRef<HTMLTextAreaElement>(null);
  const retry = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    if (status === "failed" && document.activeElement === field.current) {
      retry.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
    }
  }, [status]);

  return (
    <div className="rounded-md border bg-background p-3">
      <label htmlFor={textareaId} className="block text-sm font-medium leading-5">
        {question}
      </label>
      <textarea
        ref={field}
        id={textareaId}
        aria-label={stage ? `${question} ${stage}` : undefined}
        aria-describedby={statusId}
        value={answer}
        rows={3}
        className="mt-3 min-h-24 w-full resize-y rounded-md border border-primary bg-background px-3 py-2 text-base leading-6 outline-none transition-[border-color,box-shadow] duration-200 ease-out placeholder:text-foreground focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2"
        onChange={(event) => onChangeAnswer(item.id, event.target.value)}
      />
      <p id={statusId} role="status" className={cn("text-sm", status === "failed" && "text-destructive")}>
        {status === "saving" && "Bezig met bewaren…"}
        {status === "saved" && showSaved && (answer.trim() ? "Antwoord bewaard." : "Antwoord verwijderd.")}
        {status === "failed" && "Je antwoord is niet bewaard."}
      </p>
      {status === "failed" && (
        <Button
          type="button"
          variant="outline"
          ref={retry}
          className="mt-2 min-h-11"
          onClick={() => {
            field.current?.focus({ preventScroll: true });
            onChangeAnswer(item.id, answer);
          }}
        >
          Opnieuw bewaren
        </Button>
      )}
    </div>
  );
}

function ChecklistCategory({
  title,
  count,
  children,
  heading: Heading = "h3"
}: {
  title: string;
  count: number;
  children: React.ReactNode;
  heading?: "h3" | "h4";
}) {
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <Heading className="text-sm font-semibold tracking-normal">{title}</Heading>
        <span className="text-sm">{count}</span>
      </div>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function groupByCategory<T extends { category: string | null }>(items: T[], fallbackTitle: string): CategoryGroup<T>[] {
  const groups = new Map<string, CategoryGroup<T>>();

  for (const item of items) {
    const rawTitle = item.category?.trim() || fallbackTitle;
    const key = rawTitle.toLocaleLowerCase("nl-BE");
    const existingGroup = groups.get(key);

    if (existingGroup) {
      existingGroup.items.push(item);
    } else {
      groups.set(key, {
        key,
        title: formatWorkbookSentence(rawTitle),
        items: [item]
      });
    }
  }

  return [...groups.values()];
}

function getTipChecklistPresentation(item: TipItemView): { title: string; body: string | null } {
  let title = item.title;
  let body = item.body;
  const pipeParts = item.cleaned_text.split("|").map((part) => part.trim()).filter(Boolean);

  if (pipeParts.length >= 2 && normalizeChecklistText(pipeParts[0]) !== normalizeChecklistText(item.original.category ?? "")) {
    title = pipeParts[0];
    body = pipeParts.slice(1).join(" | ");
  }

  // Display wording wins over what was read from the workbook text.
  title = tipCopy[item.id]?.title ?? title;
  body = tipCopy[item.id]?.body ?? body;

  if (body && normalizeChecklistText(body) === normalizeChecklistText(title)) {
    body = null;
  }

  return {
    title: formatChecklistText(title),
    body: body ? formatChecklistText(body) : null
  };
}

function formatChecklistText(text: string): string {
  return formatWorkbookSentence(text).replace(/,(\S)/g, ", $1");
}

function normalizeChecklistText(text: string): string {
  return text.replace(/\s+/g, " ").trim().toLocaleLowerCase("nl-BE");
}

function progressFromTips(items: TipItemView[]): ProgressStats {
  return progressFromNumbers(
    items.filter((item) => item.completed).length,
    items.length
  );
}

function progressFromAnswers(items: TipItemView[], answers: BirthPlanAnswerMap): ProgressStats {
  return progressFromNumbers(
    items.filter((item) => answers[item.id]?.trim()).length,
    items.length
  );
}

function progressFromNumbers(completed: number, total: number): ProgressStats {
  return {
    total,
    completed,
    percentage: total === 0 ? 0 : Math.round((completed / total) * 100)
  };
}
