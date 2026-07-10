import { useEffect, useMemo, useState } from "react";
import {
  Baby,
  BriefcaseMedical,
  CheckCircle2,
  ClipboardList,
  Copy,
  FileText,
  Gift,
  Lightbulb,
  ShoppingBag,
  type LucideIcon
} from "lucide-react";
import { Link } from "react-router-dom";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  getBirthPlanAnswerMap,
  getPurchaseItems,
  getPurchasePhases,
  getPurchaseProgress,
  getTipItemsByModule,
  saveBirthPlanAnswer,
  setPurchaseItemBought,
  setTipItemCompleted,
  type BirthPlanAnswerMap,
  type PurchaseItemView,
  type PurchaseProgress,
  type TipItemView
} from "@/db/repositories";
import { formatTipGroupTitle, formatWorkbookSentence, getRelatedTipNumber } from "@/features/timeline/timelineTaskPresentation";
import { cn } from "@/lib/utils";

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

export function ListsScreen() {
  const [purchaseItems, setPurchaseItems] = useState<PurchaseItemView[]>([]);
  const [purchaseProgress, setPurchaseProgress] = useState<PurchaseProgress | null>(null);
  const [hospitalBagItems, setHospitalBagItems] = useState<TipItemView[]>([]);
  const [careBagItems, setCareBagItems] = useState<TipItemView[]>([]);
  const [birthPlanItems, setBirthPlanItems] = useState<TipItemView[]>([]);
  const [freebieItems, setFreebieItems] = useState<TipItemView[]>([]);
  const [birthPlanAnswers, setBirthPlanAnswers] = useState<BirthPlanAnswerMap>({});
  const [copyConfirmed, setCopyConfirmed] = useState(false);
  const phases = getPurchasePhases();

  async function loadLists() {
    const [nextPurchaseItems, nextPurchaseProgress, nextHospitalBag, nextCareBag, nextBirthPlan, nextFreebies, nextAnswers] =
      await Promise.all([
        getPurchaseItems(),
        getPurchaseProgress(),
        getTipItemsByModule("hospital_bag"),
        getTipItemsByModule("care_bag"),
        getTipItemsByModule("birth_plan"),
        getTipItemsByModule("freebies_discounts"),
        getBirthPlanAnswerMap()
      ]);

    setPurchaseItems(nextPurchaseItems);
    setPurchaseProgress(nextPurchaseProgress);
    setHospitalBagItems(nextHospitalBag);
    setCareBagItems(nextCareBag);
    setBirthPlanItems(nextBirthPlan);
    setFreebieItems(nextFreebies);
    setBirthPlanAnswers(nextAnswers);
  }

  async function togglePurchaseItem(itemId: string, bought: boolean) {
    await setPurchaseItemBought(itemId, bought);
    await loadLists();
  }

  async function toggleChecklistItem(itemId: string, completed: boolean) {
    await setTipItemCompleted(itemId, completed);
    await loadLists();
  }

  function updateBirthPlanAnswer(questionId: string, answer: string) {
    setBirthPlanAnswers((currentAnswers) => ({ ...currentAnswers, [questionId]: answer }));
  }

  async function persistBirthPlanAnswer(questionId: string, answer: string) {
    await saveBirthPlanAnswer(questionId, answer);
  }

  const birthPlanText = useMemo(
    () =>
      birthPlanItems
        .map((item) => {
          const answer = birthPlanAnswers[item.id]?.trim();
          return `${formatWorkbookSentence(item.title)}\n${answer || ""}`;
        })
        .join("\n\n"),
    [birthPlanAnswers, birthPlanItems]
  );

  async function copyBirthPlan() {
    if (!navigator.clipboard || birthPlanText.trim().length === 0) {
      return;
    }

    await navigator.clipboard.writeText(birthPlanText);
    setCopyConfirmed(true);
    window.setTimeout(() => setCopyConfirmed(false), 1800);
  }

  useEffect(() => {
    void loadLists();
  }, []);

  const purchaseStats = progressFromNumbers(purchaseProgress?.bought ?? 0, purchaseProgress?.total ?? 0);
  const hospitalStats = progressFromTips(hospitalBagItems);
  const careStats = progressFromTips(careBagItems);
  const birthPlanStats = progressFromAnswers(birthPlanItems, birthPlanAnswers);

  return (
    <section className="motion-stagger space-y-4">
      <header className="space-y-1">
        <Badge>Lijsten</Badge>
        <h1 className="text-2xl font-semibold tracking-normal">Praktisch klaarzetten</h1>
        <p className="text-sm text-muted-foreground">Aankopen, tassen en geboorteplan.</p>
      </header>

      <Tabs defaultValue="purchases" className="space-y-4">
        <TabsList className="grid h-auto w-full grid-cols-2 gap-2 bg-transparent p-0 text-foreground">
          <SummaryCard value="purchases" icon={ShoppingBag} title="Aankopen" stats={purchaseStats} label="gekocht" />
          <SummaryCard value="hospital-bag" icon={BriefcaseMedical} title="Vluchtkoffer" stats={hospitalStats} label="klaar" />
          <SummaryCard value="care-bag" icon={Baby} title="Verzorging" stats={careStats} label="klaar" />
          <SummaryCard value="birth-plan" icon={FileText} title="Geboorteplan" stats={birthPlanStats} label="ingevuld" />
        </TabsList>

        <TabsContent value="purchases" className="space-y-4">
          <PurchasePlanner
            items={purchaseItems}
            phases={phases}
            progress={purchaseProgress}
            freebieItems={freebieItems}
            onToggle={togglePurchaseItem}
          />
        </TabsContent>

        <TabsContent value="hospital-bag" className="space-y-4">
          <TipChecklist
            icon={BriefcaseMedical}
            title="Vluchtkoffer"
            items={hospitalBagItems}
            emptyText="Nog geen items voor de vluchtkoffer."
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
            copied={copyConfirmed}
            onCopy={copyBirthPlan}
            onChangeAnswer={updateBirthPlanAnswer}
            onSaveAnswer={persistBirthPlanAnswer}
          />
        </TabsContent>
      </Tabs>
    </section>
  );
}

function SummaryCard({
  value,
  icon: Icon,
  title,
  stats,
  label
}: {
  value: string;
  icon: LucideIcon;
  title: string;
  stats: ProgressStats;
  label: string;
}) {
  return (
    <TabsTrigger
      value={value}
      className="h-auto min-h-[5.25rem] w-full flex-col items-start justify-between gap-1 whitespace-normal rounded-md border bg-card p-3 text-left text-sm text-card-foreground shadow-sm transition-[background-color,border-color,box-shadow,transform] duration-200 ease-out data-[state=active]:border-primary data-[state=active]:bg-card data-[state=active]:shadow-sm"
    >
      <span className="flex w-full min-w-0 items-center gap-2">
        <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0 whitespace-nowrap text-[13px] font-medium leading-5">{title}</span>
      </span>
      <span className="mt-2 text-lg font-semibold">
        {stats.completed}/{stats.total || 0}
      </span>
      <span className="text-xs text-muted-foreground">{label}</span>
    </TabsTrigger>
  );
}

function PurchasePlanner({
  items,
  phases,
  progress,
  freebieItems,
  onToggle
}: {
  items: PurchaseItemView[];
  phases: ReturnType<typeof getPurchasePhases>;
  progress: PurchaseProgress | null;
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
  const openPhaseValues = phasesWithItems.map(({ phase }) => phase.code);

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle>Aankopen</CardTitle>
              <CardDescription>
                {progress?.bought ?? 0} van {progress?.total ?? "..."} aangeduid.
              </CardDescription>
            </div>
            <ShoppingBag className="h-5 w-5 text-primary" aria-hidden="true" />
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <Progress value={progress?.completion_percentage ?? 0} />
          {freebieItems.length > 0 ? (
            <div className="rounded-md border bg-background p-3">
              <div className="flex items-start gap-3">
                <Gift className="mt-0.5 h-4 w-4 text-primary" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="font-medium">Gratis babyspullen en kortingen</div>
                  <div className="mt-1 text-sm text-muted-foreground">
                    {freebieItems.length} kooptips uit je workbook.
                  </div>
                  <Button asChild variant="ghost" size="sm" className="mt-2 px-2">
                    <Link to="/tips?groep=7">
                      <Gift className="h-4 w-4" aria-hidden="true" />
                      Kooptips openen
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Accordion key={openPhaseValues.join("|")} type="multiple" defaultValue={openPhaseValues} className="space-y-3">
        {phasesWithItems.map(({ phase, items: phaseItems }) => (
          <AccordionItem key={phase.id} value={phase.code} className="rounded-md border bg-card px-3">
            <AccordionTrigger className="hover:no-underline">
              <span>
                {formatTipGroupTitle(phase.title)}
                <span className="ml-2 text-xs font-normal text-muted-foreground">{phaseItems.length} items</span>
              </span>
            </AccordionTrigger>
            <AccordionContent className="space-y-4">
              {groupByCategory(phaseItems, "Basis").map((group) => (
                <ChecklistCategory key={group.key} title={group.title} count={group.items.length}>
                  {group.items.map((item) => (
                    <PurchaseChecklistItem key={item.id} item={item} onToggle={onToggle} />
                  ))}
                </ChecklistCategory>
              ))}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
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

  return (
    <article className="rounded-md border bg-background p-3 text-sm transition-[background-color,border-color,color,box-shadow,transform] duration-200 ease-out">
      <div className="flex items-start gap-3">
        <Checkbox
          id={item.id}
          checked={item.bought}
          aria-label={`${formatWorkbookSentence(item.title)} aanduiden als gekocht`}
          onCheckedChange={(checked) => void onToggle(item.id, checked === true)}
        />
        <div className="min-w-0 flex-1 space-y-2">
          <div className={cn("font-medium leading-5 text-foreground", item.bought && "text-muted-foreground line-through")}>
            {formatWorkbookSentence(item.title)}
          </div>
          <div className="flex flex-wrap gap-2">
            {item.quantity ? <Badge variant="outline">{item.quantity} stuks</Badge> : null}
            {relatedTipNumber ? (
              <Button asChild variant="ghost" size="sm" className="min-h-8 px-2">
                <Link to={`/tips?groep=${relatedTipNumber}`}>
                  <Lightbulb className="h-4 w-4" aria-hidden="true" />
                  Tips nr. {relatedTipNumber}
                </Link>
              </Button>
            ) : item.notes ? (
              <Badge variant="secondary">{formatWorkbookSentence(item.notes)}</Badge>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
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
          <Progress value={stats.percentage} />
        </CardContent>
      </Card>

      {items.length === 0 ? (
        <div className="rounded-md border bg-card p-4 text-sm text-muted-foreground">{emptyText}</div>
      ) : (
        <div className="motion-list space-y-4">
          {groupByCategory(items, "Basis").map((group) => (
            <ChecklistCategory key={group.key} title={group.title} count={group.items.length}>
              {group.items.map((item) => (
                <TipChecklistItem key={item.id} item={item} onToggle={onToggle} />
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
  onToggle
}: {
  item: TipItemView;
  onToggle: (itemId: string, completed: boolean) => Promise<void>;
}) {
  const presentation = getTipChecklistPresentation(item);

  return (
    <article className="rounded-md border bg-background p-3 text-sm transition-[background-color,border-color,color,box-shadow,transform] duration-200 ease-out">
      <div className="flex items-start gap-3">
        <Checkbox
          id={item.id}
          checked={item.completed}
          aria-label={`${presentation.title} aanduiden als klaar`}
          onCheckedChange={(checked) => void onToggle(item.id, checked === true)}
        />
        <div className="min-w-0 flex-1 space-y-1">
          <div className={cn("font-medium leading-5 text-foreground", item.completed && "text-muted-foreground line-through")}>
            {presentation.title}
          </div>
          {presentation.body ? <p className="text-sm leading-5 text-muted-foreground">{presentation.body}</p> : null}
        </div>
      </div>
    </article>
  );
}

function BirthPlanBuilder({
  items,
  answers,
  stats,
  copied,
  onCopy,
  onChangeAnswer,
  onSaveAnswer
}: {
  items: TipItemView[];
  answers: BirthPlanAnswerMap;
  stats: ProgressStats;
  copied: boolean;
  onCopy: () => Promise<void>;
  onChangeAnswer: (questionId: string, answer: string) => void;
  onSaveAnswer: (questionId: string, answer: string) => Promise<void>;
}) {
  const groupedItems = groupByCategory(items, "Algemeen");

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle>Geboorteplan</CardTitle>
              <CardDescription>
                {stats.completed} van {stats.total} vragen ingevuld.
              </CardDescription>
            </div>
            <ClipboardList className="h-5 w-5 text-primary" aria-hidden="true" />
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <Progress value={stats.percentage} />
          <Button type="button" variant="outline" className="w-full" onClick={() => void onCopy()}>
            {copied ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            {copied ? "Gekopieerd" : "Geboorteplan kopiëren"}
          </Button>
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
              <AccordionTrigger className="hover:no-underline">
                <span>
                  {group.title}
                  <span className="ml-2 text-xs font-normal text-muted-foreground">{group.items.length} vragen</span>
                </span>
              </AccordionTrigger>
              <AccordionContent className="space-y-3">
                {group.items.map((item) => (
                  <BirthPlanQuestion
                    key={item.id}
                    item={item}
                    answer={answers[item.id] ?? ""}
                    onChangeAnswer={onChangeAnswer}
                    onSaveAnswer={onSaveAnswer}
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
  answer,
  onChangeAnswer,
  onSaveAnswer
}: {
  item: TipItemView;
  answer: string;
  onChangeAnswer: (questionId: string, answer: string) => void;
  onSaveAnswer: (questionId: string, answer: string) => Promise<void>;
}) {
  const textareaId = `${item.id}-answer`;

  return (
    <div className="rounded-md border bg-background p-3">
      <label htmlFor={textareaId} className="block text-sm font-medium leading-5">
        {formatWorkbookSentence(item.title)}
      </label>
      <textarea
        id={textareaId}
        value={answer}
        rows={3}
        className="mt-3 min-h-24 w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm leading-5 outline-none transition-[border-color,box-shadow] duration-200 ease-out placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        placeholder="Jouw voorkeuren..."
        onChange={(event) => onChangeAnswer(item.id, event.target.value)}
        onBlur={(event) => void onSaveAnswer(item.id, event.target.value)}
      />
    </div>
  );
}

function ChecklistCategory({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold tracking-normal">{title}</h3>
        <Badge variant="outline">{count}</Badge>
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

  if (pipeParts.length >= 2) {
    title = pipeParts[0];
    body = pipeParts.slice(1).join(" | ");
  }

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
