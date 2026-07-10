import { useEffect, useMemo, useState } from "react";
import { BookmarkCheck, ChevronDown, ExternalLink, Search, Star } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getTipGroups, getTipItems, setTipFavorite, type TipItemView } from "@/db/repositories";
import { formatTipGroupTitle, formatWorkbookSentence } from "@/features/timeline/timelineTaskPresentation";
import { cn } from "@/lib/utils";

export function TipsScreen() {
  const [items, setItems] = useState<TipItemView[]>([]);
  const [query, setQuery] = useState("");
  const [expandedTipIds, setExpandedTipIds] = useState<Set<string>>(new Set());
  const [searchParams, setSearchParams] = useSearchParams();
  const groups = getTipGroups();
  const selectedGroup = Number(searchParams.get("groep")) || null;
  const favoritesOnly = searchParams.get("favorieten") === "1";
  const favoriteCount = items.filter((item) => item.favorite).length;

  async function loadItems() {
    setItems(await getTipItems());
  }

  async function toggleFavorite(itemId: string, favorite: boolean) {
    await setTipFavorite(itemId, favorite);
    await loadItems();
  }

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

  useEffect(() => {
    void loadItems();
  }, []);

  function selectAll() {
    setSearchParams(new URLSearchParams());
  }

  function selectFavorites() {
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

  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("nl-BE");
    const scopedItems = favoritesOnly
      ? items.filter((item) => item.favorite)
      : selectedGroup
        ? items.filter((item) => item.group_nr === selectedGroup)
        : items;

    if (!normalizedQuery) {
      return scopedItems;
    }

    return scopedItems.filter((item) =>
      [item.title, item.body, item.category, item.group_title, item.cleaned_text, item.url]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("nl-BE")
        .includes(normalizedQuery)
    );
  }, [favoritesOnly, items, query, selectedGroup]);

  return (
    <section className="motion-stagger space-y-4">
      <header className="space-y-1">
        <Badge>Tips</Badge>
        <h1 className="text-2xl font-semibold tracking-normal">Tips lezen</h1>
        <p className="text-sm text-muted-foreground">{filteredItems.length} tips zichtbaar.</p>
      </header>

      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          value={query}
          className="pl-12"
          placeholder="Zoek tips..."
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      <div className="motion-list flex flex-wrap gap-2">
        <Button type="button" variant={!selectedGroup && !favoritesOnly ? "default" : "outline"} size="sm" onClick={selectAll}>
          Alle
        </Button>
        <Button type="button" variant={favoritesOnly ? "default" : "outline"} size="sm" onClick={selectFavorites}>
          <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
          Favorieten
          <Badge variant="secondary">{favoriteCount}</Badge>
        </Button>
        {groups.map((group) => (
          <Button
            key={group.id}
            type="button"
            variant={selectedGroup === group.group_nr && !favoritesOnly ? "default" : "outline"}
            size="sm"
            className="h-auto min-h-9 max-w-full justify-start px-2 text-left"
            onClick={() => selectGroup(group.group_nr)}
          >
            {group.group_nr}. {formatTipGroupTitle(group.title)}
          </Button>
        ))}
      </div>

      {filteredItems.length === 0 ? (
        <Card>
          <CardContent className="p-4 text-sm text-muted-foreground">
            {favoritesOnly ? "Nog geen favoriete tips." : "Geen tips gevonden."}
          </CardContent>
        </Card>
      ) : (
        <div className="motion-list space-y-3">
          {filteredItems.map((item) => (
            <TipCard
              key={item.id}
              item={item}
              expanded={expandedTipIds.has(item.id)}
              onToggleExpanded={() => toggleExpanded(item.id)}
              onToggleFavorite={() => void toggleFavorite(item.id, !item.favorite)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function TipCard({
  item,
  expanded,
  onToggleExpanded,
  onToggleFavorite
}: {
  item: TipItemView;
  expanded: boolean;
  onToggleExpanded: () => void;
  onToggleFavorite: () => void;
}) {
  const title = formatTipText(item.title);
  const body = getReadableTipBody(item, title);
  const groupTitle = formatTipGroupTitle(item.group_title);
  const hasDetails = Boolean(body || item.url);
  const isExpanded = hasDetails && expanded;
  const titleContent = (
    <>
      <span className="block whitespace-normal break-words text-sm font-medium leading-6 text-foreground">
        {title}
      </span>
      <span className="mt-2 flex flex-wrap gap-2">
        <Badge variant="secondary">{groupTitle}</Badge>
        {item.category ? <Badge variant="outline">{formatTipText(item.category)}</Badge> : null}
        {item.resource_type ? <Badge variant="outline">{formatTipText(item.resource_type)}</Badge> : null}
        {item.url ? <Badge variant="outline">Link</Badge> : null}
      </span>
    </>
  );

  return (
    <Card className={cn("motion-tip-card", item.favorite && "is-favorite")}>
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            className="motion-star mt-0.5 rounded-md p-1 text-primary transition-transform duration-150 ease-out active:scale-90 focus:outline-none focus:ring-2 focus:ring-ring"
            aria-label={item.favorite ? "Verwijder favoriet" : "Maak favoriet"}
            onClick={onToggleFavorite}
          >
            <Star className="h-5 w-5" fill={item.favorite ? "currentColor" : "none"} aria-hidden="true" />
          </button>

          {hasDetails ? (
            <button
              type="button"
              className="min-w-0 flex-1 text-left focus:outline-none focus:ring-2 focus:ring-ring"
              aria-expanded={isExpanded}
              onClick={onToggleExpanded}
            >
              {titleContent}
            </button>
          ) : (
            <div className="min-w-0 flex-1">{titleContent}</div>
          )}

          {hasDetails ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={isExpanded ? "Tip sluiten" : "Tip openen"}
              aria-expanded={isExpanded}
              onClick={onToggleExpanded}
            >
              <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", isExpanded && "rotate-180")} aria-hidden="true" />
            </Button>
          ) : null}
        </div>

        {isExpanded ? (
          <div className="motion-content mt-4 space-y-3 border-t pt-3 text-sm leading-6 text-muted-foreground">
            {body ? <p className="whitespace-normal break-words">{body}</p> : null}
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">Lijst tips nr. {item.group_nr}</Badge>
            </div>
            {item.url ? (
              <Button asChild variant="outline" size="sm" className="max-w-full justify-start">
                <a href={item.url} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  <span className="min-w-0 break-all text-left">{item.url}</span>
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
