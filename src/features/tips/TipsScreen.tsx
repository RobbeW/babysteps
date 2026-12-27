import { RepositorySection } from "@/components/RepositorySection";
import { useRepositoryRefresh } from "@/db/useRepositoryRefresh";
import { useMemo, useRef, useState } from "react";
import { BookmarkCheck, ChevronDown, ExternalLink, Search, Star } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { BackLink } from "@/app/shell/BackLink";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getTipGroups, getTipItems, setTipFavorite, type TipItemView } from "@/db/repositories";
import { formatTipGroupTitle, formatWorkbookSentence, linkLabel } from "@/features/timeline/timelineTaskPresentation";
import { cn } from "@/lib/utils";

const discountNotice = <p className="text-sm text-foreground">Kortingen kunnen verlopen zijn. Kijk de voorwaarden na bij de winkel.</p>;

export function TipsScreen() {
  const [items, setItems] = useState<TipItemView[]>([]);
  const [query, setQuery] = useState("");
  const [topicsOpen, setTopicsOpen] = useState(false);
  const topicsTrigger = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const allFilter = useRef<HTMLButtonElement>(null);
  const favoritesFilter = useRef<HTMLButtonElement>(null);
  const stars = useRef(new Map<string, HTMLButtonElement>());
  const [expandedTipIds, setExpandedTipIds] = useState<Set<string>>(new Set());
  const [openTopics, setOpenTopics] = useState<string[]>([]);
  const [searchParams, setSearchParams] = useSearchParams();
  const groups = getTipGroups().filter((group) => items.some((item) => item.group_nr === group.group_nr));
  const selectedGroup = Number(searchParams.get("groep")) || null;
  const favoritesOnly = searchParams.get("favorieten") === "1";
  const selectedTopic = !favoritesOnly ? groups.find((group) => group.group_nr === selectedGroup) : undefined;
  const favoriteCount = items.filter((item) => item.favorite).length;

  const source = useRepositoryRefresh(getTipItems, setItems);
  const browsing = !query.trim() && !selectedGroup && !favoritesOnly;

  function toggleExpanded(itemId: string) {
    setExpandedTipIds((currentIds) => {
      const nextIds = new Set(currentIds);
      if (nextIds.has(itemId)) {
        nextIds.delete(itemId);
      } else {
        nextIds.add(itemId);
      }
      return nextIds;
    });
  }

  function selectAll() {
    setTopicsOpen(false);
    setSearchParams(new URLSearchParams());
  }

  function showAllTips() {
    setQuery("");
    selectAll();
  }

  function selectFavorites() {
    setTopicsOpen(false);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("groep");
    nextParams.set("favorieten", "1");
    setSearchParams(nextParams);
  }

  function selectGroup(groupNumber: number) {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("favorieten");
    nextParams.set("groep", String(groupNumber));
    setSearchParams(nextParams);
  }

  const scopedItems = useMemo(() => {
    if (favoritesOnly) return items.filter((item) => item.favorite);
    if (selectedGroup) return items.filter((item) => item.group_nr === selectedGroup);
    return items;
  }, [favoritesOnly, items, selectedGroup]);

  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("nl-BE");
    if (!normalizedQuery) {
      return scopedItems;
    }

    return scopedItems.filter((item) =>
      [item.title, item.body, item.category, formatTipGroupTitle(item.group_title), item.group_title, item.cleaned_text, item.url, item.resource_type, item.original.title, item.original.body, item.original.category]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("nl-BE")
        .includes(normalizedQuery)
    );
  }, [query, scopedItems]);

  async function toggleFavorite(itemId: string, favorite: boolean, keyboard: boolean) {
    const active = stars.current.get(itemId);
    const restoreFocus = keyboard && favoritesOnly && !favorite && active === document.activeElement && active?.matches(":focus-visible");
    const index = filteredItems.findIndex((item) => item.id === itemId);
    const neighbours = [...filteredItems.slice(index + 1), ...filteredItems.slice(0, index).reverse()]
      .map((item) => item.id);
    await source.save(() => setTipFavorite(itemId, favorite));
    if (!restoreFocus || !active) return;
    requestAnimationFrame(() => {
      if (active.isConnected || document.activeElement !== document.body || !favoritesFilter.current?.isConnected) return;
      const target = neighbours.map((id) => stars.current.get(id)).find((element) => element?.isConnected)
        ?? favoritesFilter.current;
      target.focus();
    });
  }

  function emptyMessage() {
    if (!items.length) return "Er zijn nog geen tips beschikbaar.";
    if (!scopedItems.length) {
      return favoritesOnly ? "Je hebt nog geen favorieten. Kies het sterretje bij een tip." : "Er zijn nog geen tips over dit onderwerp.";
    }
    if (favoritesOnly) return "Geen van je favoriete tips past bij je zoekopdracht.";
    if (selectedGroup) return "Geen tips gevonden binnen dit onderwerp.";
    return "Geen tips gevonden voor je zoekopdracht.";
  }

  function tipCard(item: TipItemView, inTopic: boolean) {
    return (
      <TipCard
        key={item.id}
        item={item}
        inTopic={inTopic}
        expanded={expandedTipIds.has(item.id)}
        starRef={(element) => {
          if (element) stars.current.set(item.id, element);
          else stars.current.delete(item.id);
        }}
        onToggleExpanded={() => toggleExpanded(item.id)}
        onToggleFavorite={(keyboard) => void toggleFavorite(item.id, !item.favorite, keyboard)}
      />
    );
  }

  return (
    <RepositorySection source={source} title="Tips">
      <header className="space-y-1">
        <BackLink to="/vandaag" label="Vandaag" />
        <h1 className="text-2xl font-semibold tracking-normal">Tips</h1>
        {filteredItems.length > 0 && (
          <p className="text-sm text-foreground">{filteredItems.length === 1 ? "1 tip gevonden" : `${filteredItems.length} tips gevonden`}</p>
        )}
      </header>

      <div className="relative">
        <label htmlFor="tip-search" className="sr-only">Zoek in tips</label>
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          ref={searchInput}
          id="tip-search"
          value={query}
          className="pl-12"
          placeholder="Bijvoorbeeld opvang"
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      <div className="tip-filters flex flex-wrap gap-2">
        <Button ref={allFilter} type="button" aria-pressed={!selectedGroup && !favoritesOnly} variant={!selectedGroup && !favoritesOnly ? "default" : "outline"} size="sm" onClick={selectAll}>
          Alle
        </Button>
        <Button ref={favoritesFilter} type="button" aria-pressed={favoritesOnly} variant={favoritesOnly ? "default" : "outline"} size="sm" onClick={selectFavorites}>
          <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
          Favorieten
          <span>({favoriteCount})</span>
        </Button>
      </div>

      {groups.length > 0 && !browsing && (
        <div className="space-y-2">
          <Button
            ref={topicsTrigger}
            type="button"
            variant="outline"
            className="min-h-11 w-full justify-between whitespace-normal text-left focus-visible:ring-2 focus-visible:ring-ring"
            aria-expanded={topicsOpen}
            aria-controls="tip-topics"
            onClick={() => setTopicsOpen((open) => !open)}
          >
            <span className="min-w-0 [overflow-wrap:anywhere]">
              Onderwerpen{!topicsOpen && selectedTopic ? ` · ${formatTipGroupTitle(selectedTopic.title)}` : ""}
            </span>
            <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform duration-150", topicsOpen && "rotate-180")} aria-hidden="true" />
          </Button>
          <div id="tip-topics" hidden={!topicsOpen} className={topicsOpen ? "tip-filters flex flex-wrap gap-2" : "hidden"}>
            {groups.map((group) => (
              <Button
                key={group.id}
                type="button"
                aria-pressed={selectedGroup === group.group_nr && !favoritesOnly}
                variant={selectedGroup === group.group_nr && !favoritesOnly ? "default" : "outline"}
                size="sm"
                className="min-h-11 max-w-full justify-start whitespace-normal px-2 text-left [overflow-wrap:anywhere]"
                onClick={(event) => {
                  selectGroup(group.group_nr);
                  setTopicsOpen(false);
                  if (event.detail === 0) topicsTrigger.current?.focus();
                }}
              >
                {formatTipGroupTitle(group.title)}
              </Button>
            ))}
          </div>
        </div>
      )}

      {filteredItems.length === 0 ? (
        <Card>
          <CardContent className="space-y-3 p-4 text-sm">
            <p>{emptyMessage()}</p>
            <div className="flex flex-wrap gap-2">
              {scopedItems.length > 0 && (
                <Button type="button" variant="outline" size="sm" onClick={(event) => {
                  setQuery("");
                  if (event.detail === 0 && document.activeElement === event.currentTarget) searchInput.current?.focus();
                }}>
                  Wis zoekopdracht
                </Button>
              )}
              {items.length > 0 && (favoritesOnly || selectedGroup) && (
                <Button type="button" variant="outline" size="sm" onClick={(event) => {
                  showAllTips();
                  if (event.detail === 0 && document.activeElement === event.currentTarget) allFilter.current?.focus();
                }}>
                  Bekijk alle tips
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ) : browsing ? (
        <Accordion type="multiple" value={openTopics} onValueChange={setOpenTopics} className="space-y-3">
          {groups.map((group) => {
            const groupItems = filteredItems.filter((item) => item.group_nr === group.group_nr);
            return (
              <AccordionItem key={group.id} value={group.id} className="rounded-md border bg-card px-3">
                <AccordionTrigger className="gap-2">
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    {formatTipGroupTitle(group.title)}
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      {groupItems.length === 1 ? "1 tip" : `${groupItems.length} tips`}
                    </span>
                  </span>
                </AccordionTrigger>
                <AccordionContent className="space-y-3">
                  {group.app_module === "freebies_discounts" && discountNotice}
                  {groupItems.map((item) => tipCard(item, true))}
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      ) : (
        <div className="space-y-3">
          {selectedTopic?.app_module === "freebies_discounts" && discountNotice}
          {filteredItems.map((item) => tipCard(item, !!selectedTopic))}
        </div>
      )}
    </RepositorySection>
  );
}

function TipCard({
  item,
  inTopic,
  expanded,
  starRef,
  onToggleExpanded,
  onToggleFavorite
}: {
  item: TipItemView;
  inTopic: boolean;
  expanded: boolean;
  starRef: (element: HTMLButtonElement | null) => void;
  onToggleExpanded: () => void;
  onToggleFavorite: (keyboard: boolean) => void;
}) {
  const title = formatTipText(item.title);
  const body = getReadableTipBody(item, title);
  const groupTitle = formatTipGroupTitle(item.group_title);
  const hasDetails = Boolean(body || item.url);
  const isExpanded = hasDetails && expanded;
  const topic = inTopic || groupTitle.toLocaleLowerCase("nl-BE") === "algemeen" ? null : groupTitle;
  const metadata = [item.category, item.resource_type]
    .filter((value): value is string => Boolean(value))
    .map(formatTipText)
    .filter((value) => !/^(algemeen|link)$/i.test(value) && !(inTopic && /^vraag$/i.test(value)));
  const titleContent = (
    <span className="block min-w-0 flex-1">
      <span className="block whitespace-normal break-words text-sm font-medium leading-6 text-foreground">
        {title}
      </span>
      {(topic || (!hasDetails && metadata.length > 0)) && (
        <span className="mt-1 block text-xs leading-5 text-muted-foreground">
          {[topic, ...(!hasDetails ? metadata : [])].filter(Boolean).join(" · ")}
        </span>
      )}
    </span>
  );

  return (
    <Card className={cn("motion-tip-card [overflow-wrap:anywhere]", item.favorite && "is-favorite")}>
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <button
            ref={starRef}
            type="button"
            className="motion-star inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-primary motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out motion-safe:active:scale-[0.95] focus:outline-none focus:ring-2 focus:ring-ring"
            aria-label={`Favoriet voor ${[title, item.category ? formatTipText(item.category) : groupTitle].join(", ")}`}
            aria-pressed={item.favorite}
            onClick={(event) => onToggleFavorite(event.detail === 0)}
          >
            <Star className="h-5 w-5" fill={item.favorite ? "currentColor" : "none"} aria-hidden="true" />
          </button>

          {hasDetails ? (
            <button
              type="button"
              className="flex min-h-11 min-w-0 flex-1 items-start gap-2 rounded-md text-left focus:outline-none focus:ring-2 focus:ring-ring"
              aria-expanded={isExpanded}
              onClick={onToggleExpanded}
            >
              {titleContent}
              <ChevronDown className={cn("mt-3 h-4 w-4 shrink-0 transition-transform duration-150", isExpanded && "rotate-180")} aria-hidden="true" />
            </button>
          ) : (
            titleContent
          )}
        </div>

        {isExpanded ? (
          <div className="mt-4 space-y-3 border-t pt-3 text-sm leading-6 text-muted-foreground">
            {body ? <p className="whitespace-normal break-words">{body}</p> : null}
            {metadata.length > 0 && <p>{metadata.join(" · ")}</p>}
            {item.url ? (
              <Button asChild variant="outline" size="sm" className="max-w-full justify-start">
                <a href={item.url} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  <span className="min-w-0 break-all text-left">{linkLabel(item.url)}</span>
                </a>
              </Button>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function getReadableTipBody(item: TipItemView, formattedTitle: string): string | null {
  const body = item.body ? formatTipText(item.body) : null;
  if (body && normalizeTipText(body) !== normalizeTipText(formattedTitle)) {
    return body;
  }

  return null;
}

function formatTipText(text: string): string {
  return formatWorkbookSentence(text)
    .replace(/-->/g, "->")
    .replace(/,(\S)/g, ", $1")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeTipText(text: string): string {
  return text.replace(/\s+/g, " ").trim().toLocaleLowerCase("nl-BE");
}
