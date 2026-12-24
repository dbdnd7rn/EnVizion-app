// Search for the Learn module. It only finds content that already exists: published guides,
// catalog topics, everyday care topics and specialists. It never maps a symptom to a condition.
import { normalizeCareToolSearch } from "./careToolSearch.ts";
import { categoryForGuide, everydayTopics, learnCategories } from "./learnPresentation.ts";
import { specialistNames, specialists } from "./content.ts";
import { everydayHelp } from "./learnEverydayWords.ts";

export type LearnSearchKind = "condition" | "guide" | "topic" | "specialist";
export type LearnSearchItem = {
  key: string;
  kind: LearnSearchKind;
  id: string;
  title: string;
  subtitle: string;
  /** Another name that counts as the title, such as the medical name of a specialist. */
  alias?: string;
  icon: string;
  tint?: string;
  keywords: string;
  description: string;
};
type GuideInput = { id: string; title: string; icon: string; category?: string; description?: string; readTime?: string };
type TopicInput = { id: string; title: string; icon: string; keywords: string };

export const learnSearchGroups: Record<LearnSearchKind, string> = {
  condition: "Conditions", guide: "Guides", topic: "Everyday care", specialist: "Specialists",
};

/** One-tap searches in everyday words. A test checks that each one finds something without published guides. */
export const learnSearchSuggestions = ["Memory", "Breathing", "Blood sugar", "Stroke", "Dialysis", "Medications"] as const;

/** Published guides replace the catalog topic with the same id, so nothing is listed twice. */
export function learnSearchIndex(guides: GuideInput[], topics: TopicInput[]): LearnSearchItem[] {
  const byTitle = (a: LearnSearchItem, b: LearnSearchItem) => a.title.localeCompare(b.title);
  const published = guides.map((guide): LearnSearchItem => {
    const condition = guide.category === "Condition guide";
    const area = condition ? categoryForGuide(guide)?.title : guide.category;
    return {
      key: "guide-" + guide.id, kind: condition ? "condition" : "guide", id: guide.id, title: guide.title, icon: guide.icon,
      subtitle: [area, guide.readTime].filter(Boolean).join(" · "),
      keywords: [guide.id, guide.category, area, topics.find((topic) => topic.id === guide.id)?.keywords].filter(Boolean).join(" "),
      description: guide.description ?? "",
    };
  });
  const catalog = topics.filter((topic) => !guides.some((guide) => guide.id === topic.id)).map((topic): LearnSearchItem => {
    const area = learnCategories.find((category) => category.topicIds.includes(topic.id))?.title ?? "";
    return { key: "catalog-" + topic.id, kind: "condition", id: topic.id, title: topic.title, icon: topic.icon, subtitle: area,
      keywords: topic.id + " " + topic.keywords + " " + area, description: "" };
  });
  const everyday = everydayTopics.map((topic): LearnSearchItem => ({
    key: "topic-" + topic.id, kind: "topic", id: topic.id, title: topic.title, icon: topic.icon, tint: topic.tint,
    subtitle: "Guides and care tools", keywords: topic.term + " " + topic.tool, description: "",
  }));
  const team = specialists.map(([title, focus], index): LearnSearchItem => ({
    key: "specialist-" + index, kind: "specialist", id: String(index), title: specialistNames[index].plain, alias: title + " " + specialistNames[index].role,
    subtitle: specialistNames[index].role + " · " + focus.charAt(0).toLowerCase() + focus.slice(1), icon: "people-outline", tint: "#F3ECF9",
    keywords: ["doctor specialist", title, specialistNames[index].role, focus, learnCategories.find((category) => category.specialistIndex === index)?.specialistRole].filter(Boolean).join(" "),
    description: "",
  }));
  return [...[...published, ...catalog].sort(byTitle), ...everyday, ...team];
}

const FILLER = new Set(["a", "about", "an", "and", "for", "how", "in", "is", "my", "of", "on", "or", "the", "to", "what", "with"]);
const words = (text: string) => normalizeCareToolSearch(text.replace(/[’'‘`]/g, "")).split(" ").filter(Boolean);

function searchTokens(query: string): string[] {
  const all = words(query);
  const useful = all.filter((word) => !FILLER.has(word));
  return useful.length ? useful : all;
}

/** Counts typing slips, treating two swapped letters as one. Stops early once past `limit`. */
function slips(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let before: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    if (Math.min(...row) > limit) return limit + 1;
    before = previous;
    previous = row;
  }
  return previous[b.length];
}

function wordScore(token: string, word: string, forgiving: boolean): number {
  if (word === token) return 1;
  if (word.startsWith(token)) return 0.9;
  if (word.length >= 4 && token.startsWith(word) && token.length - word.length <= 2) return 0.8;
  if (!forgiving || token.length < 5 || word[0] !== token[0]) return 0;
  const limit = token.length >= 8 ? 2 : 1;
  // Also compare with the start of a longer word, so slips are forgiven while still typing.
  return Math.min(slips(token, word, limit), slips(token, word.slice(0, token.length), limit)) <= limit ? 0.5 : 0;
}

const best = (token: string, list: string[], forgiving: boolean) =>
  list.reduce((top, word) => Math.max(top, wordScore(token, word, forgiving)), 0);

export type LearnSearchResult = { items: LearnSearchItem[]; exact: boolean };
export type LearnHelpResult = LearnSearchResult & { emergency?: string; everyday: boolean };

/** Search for the Learn screen: names first, then everyday words, with emergency advice kept apart. */
export function searchLearnHelp(index: LearnSearchItem[], query: string): LearnHelpResult {
  const named = searchLearn(index, query);
  const { emergency, targets } = everydayHelp(query);
  const related = targets.map((target) => {
    const [kind, id] = target.split(":");
    return index.find((item) => item.id === id && (item.kind === kind || (kind === "condition" && item.kind === "guide")));
  }).filter((item): item is LearnSearchItem => Boolean(item));
  // Loose spelling matches would only distract from guides that really cover the words.
  const first = named.exact ? named.items : [];
  const items = related.length ? [...first, ...related.filter((item) => !first.includes(item))] : emergency ? first : named.items;
  return { items, exact: named.exact, emergency, everyday: related.length > 0 && first.length < items.length };
}

/** Best match first. When no item contains every word, `exact` is false and the closest few are returned. */
export function searchLearn(index: LearnSearchItem[], query: string): LearnSearchResult {
  const tokens = searchTokens(query);
  if (!tokens.length) return { items: [], exact: true };
  const phrase = tokens.join(" ");
  const entries = index.map((item, order) => ({
    item, order, title: words(item.title + " " + (item.alias ?? "")), keywords: words(item.keywords), description: words(item.description),
  }));
  // Forgive a slip only when the word matches nothing as typed, so "heart" never brings in "health".
  const forgive = tokens.map((token) => !entries.some((entry) =>
    [entry.title, entry.keywords, entry.description].some((list) => best(token, list, false) > 0)));
  const scored = entries.map(({ item, order, title, keywords, description }) => {
    const scores = tokens.map((token, place) => token.length === 1
      ? 10 * best(token, title, false)
      : Math.max(10 * best(token, title, forgive[place]), 5 * best(token, keywords, forgive[place]), 2 * best(token, description, false)));
    const total = scores.reduce((sum, score) => sum + score, 0) + (item.kind !== "specialist" && title.join(" ").startsWith(phrase) ? 8 : 0);
    return { item, order, total, matched: scores.filter(Boolean).length };
  }).filter((entry) => entry.matched > 0).sort((a, b) => b.matched - a.matched || b.total - a.total || a.order - b.order);
  const full = scored.filter((entry) => entry.matched === tokens.length);
  return full.length
    ? { items: full.map((entry) => entry.item), exact: true }
    : { items: scored.slice(0, 5).map((entry) => entry.item), exact: false };
}

/** Results by type. The type holding the best match comes first. */
export function groupLearnResults(items: LearnSearchItem[]) {
  const kinds = [...new Set(items.map((item) => item.kind))];
  return kinds.map((kind) => ({ kind, title: learnSearchGroups[kind], items: items.filter((item) => item.kind === kind) }));
}

/** Splits a title so the typed part can be emphasized. Joining the parts always gives the title back. */
export function highlightTitle(title: string, query: string): { text: string; hit: boolean }[] {
  const lower = title.toLowerCase();
  for (const token of [query.trim().toLowerCase(), ...searchTokens(query)].filter(Boolean)) {
    for (let at = lower.indexOf(token); at >= 0; at = lower.indexOf(token, at + 1)) {
      if (at > 0 && /[\p{L}\p{N}]/u.test(lower[at - 1])) continue;
      return [
        { text: title.slice(0, at), hit: false },
        { text: title.slice(at, at + token.length), hit: true },
        { text: title.slice(at + token.length), hit: false },
      ].filter((part) => part.text);
    }
  }
  return [{ text: title, hit: false }];
}
