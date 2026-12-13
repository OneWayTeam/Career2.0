import { skipToken, useQuery } from '@tanstack/react-query';
import {
  Award,
  Bell,
  BookOpen,
  Bot,
  Calculator,
  Compass,
  Cpu,
  GraduationCap,
  House,
  Layers,
  LayoutGrid,
  type LucideIcon,
  Map as MapIcon,
  Search,
  Settings,
  SlidersHorizontal,
  TrendingUp,
  UserCircle,
  X,
} from 'lucide-react';
import {
  Fragment,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import {
  studentDashboardExtras,
  studentExtrasQueryKeys,
  type StudentSpecialtySummary,
} from '@/services/studentDashboardExtras';
import { mapRoadmapTargetToWebRoute, studentQueryKeys } from '@/services/studentRepository';

type SearchGroup =
  | 'Навигация'
  | 'Обучение'
  | 'Поступление'
  | 'Специальность'
  | 'Аккаунт'
  | 'Этап маршрута'
  | 'Достижение';

interface SearchEntry {
  id: string;
  title: string;
  description: string;
  group: SearchGroup;
  href: string;
  keywords: string;
  Icon: LucideIcon;
  priority: number;
}

interface IndexedEntry extends SearchEntry {
  normTitle: string;
  titleWords: string[];
  normMeta: string;
  metaWords: string[];
}

interface HighlightRange {
  start: number;
  end: number;
}

const MAX_SUGGESTIONS_EMPTY = 5;
const MAX_RESULTS_QUERY = 7;

const EN_TO_RU: Readonly<Record<string, string>> = {
  q: 'й',
  w: 'ц',
  e: 'у',
  r: 'к',
  t: 'е',
  y: 'н',
  u: 'г',
  i: 'ш',
  o: 'щ',
  p: 'з',
  '[': 'х',
  ']': 'ъ',
  a: 'ф',
  s: 'ы',
  d: 'в',
  f: 'а',
  g: 'п',
  h: 'р',
  j: 'о',
  k: 'л',
  l: 'д',
  ';': 'ж',
  "'": 'э',
  z: 'я',
  x: 'ч',
  c: 'с',
  v: 'м',
  b: 'и',
  n: 'т',
  m: 'ь',
  ',': 'б',
  '.': 'ю',
  '`': 'е',
};

const RU_TO_EN: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(EN_TO_RU).map(([en, ru]) => [ru, en]),
);

const STATIC_ENTRIES: readonly SearchEntry[] = [
  {
    id: 'home',
    title: 'Главная',
    description: 'Обзор траектории, готовности и ближайших сроков',
    group: 'Навигация',
    href: '/student',
    keywords: 'главная дашборд обзор старт кабинет сводка home',
    Icon: House,
    priority: 10,
  },
  {
    id: 'roadmap',
    title: 'Карта маршрута',
    description: 'Контрольные точки и этапы подготовки к колледжу',
    group: 'Обучение',
    href: '/student/roadmap',
    keywords: 'карта маршрута дорожная этапы план траектория шаги roadmap',
    Icon: MapIcon,
    priority: 10,
  },
  {
    id: 'calculator',
    title: 'Калькулятор аттестата',
    description: 'Оценка шансов на бюджет по среднему баллу',
    group: 'Поступление',
    href: '/student/calculator',
    keywords: 'калькулятор аттестата средний балл бюджет контракт шансы оценки расчёт gpa',
    Icon: Calculator,
    priority: 10,
  },
  {
    id: 'specialties',
    title: 'Специальности СПО',
    description: 'Каталог программ Колледжа ГУАП и бюджетных мест',
    group: 'Поступление',
    href: '/student/specialties',
    keywords: 'специальности спо направления программы колледж профессии бюджетные места каталог',
    Icon: GraduationCap,
    priority: 10,
  },
  {
    id: 'navi',
    title: 'ИИ Нави',
    description: 'Интеллектуальный навигатор по поступлению в СПО',
    group: 'Навигация',
    href: '/student/navi',
    keywords: 'ии нави навигатор помощник консультант чат ассистент советник вопрос',
    Icon: Bot,
    priority: 10,
  },
  {
    id: 'learning',
    title: 'Обучение',
    description: 'Профпробы, диагностика, навыки и маршрут подготовки',
    group: 'Обучение',
    href: '/student/learning',
    keywords: 'обучение подготовка раздел учеба занятия',
    Icon: BookOpen,
    priority: 8,
  },
  {
    id: 'trials',
    title: 'Профпробы',
    description: 'Практические кейсы и онлайн-задания кафедр',
    group: 'Обучение',
    href: '/student/trials',
    keywords: 'профпробы практика кейсы задания онлайн уроки мастерская',
    Icon: Cpu,
    priority: 9,
  },
  {
    id: 'diagnostics',
    title: 'Диагностика',
    description: 'Адаптивный профиль склонностей и интересов',
    group: 'Обучение',
    href: '/student/diagnostics',
    keywords: 'диагностика тест профориентация склонности интересы ит-профиль опрос',
    Icon: Compass,
    priority: 9,
  },
  {
    id: 'skills',
    title: 'Навыки',
    description: 'Карта Hard и Soft компетенций',
    group: 'Обучение',
    href: '/student/skills',
    keywords: 'навыки компетенции hard soft профиль умения скиллы',
    Icon: Layers,
    priority: 9,
  },
  {
    id: 'admission',
    title: 'Поступление',
    description: 'Специальности, подбор, калькулятор и аналитика приёма',
    group: 'Поступление',
    href: '/student/admission',
    keywords: 'поступление прием кампания абитуриент колледж документы сроки',
    Icon: GraduationCap,
    priority: 8,
  },
  {
    id: 'matching',
    title: 'Подбор по интересам',
    description: 'Персональный рейтинг специальностей СПО ГУАП',
    group: 'Поступление',
    href: '/student/matching',
    keywords: 'подбор интересы рейтинг совпадение рекомендация выбрать направление',
    Icon: SlidersHorizontal,
    priority: 8,
  },
  {
    id: 'admission-analytics',
    title: 'Аналитика приёма',
    description: 'Динамика проходных баллов аттестата по годам',
    group: 'Поступление',
    href: '/student/admission-analytics',
    keywords: 'аналитика приёма статистика проходные баллы динамика конкурс графики',
    Icon: TrendingUp,
    priority: 8,
  },
  {
    id: 'more',
    title: 'Сервисы',
    description: 'Полный каталог разделов и инструментов кабинета',
    group: 'Навигация',
    href: '/student/more',
    keywords: 'сервисы все разделы меню каталог ещё дополнительно',
    Icon: LayoutGrid,
    priority: 7,
  },
  {
    id: 'achievements',
    title: 'Достижения',
    description: 'Открытые награды и накопленный опыт XP',
    group: 'Аккаунт',
    href: '/student/achievements',
    keywords: 'достижения награды бейджи медали опыт xp прогресс уровень',
    Icon: Award,
    priority: 9,
  },
  {
    id: 'profile',
    title: 'Профиль',
    description: 'Личные данные, аттестат и код доступа для родителя',
    group: 'Аккаунт',
    href: '/student/profile',
    keywords: 'профиль аккаунт данные код родителя класс город телефон анкета',
    Icon: UserCircle,
    priority: 9,
  },
  {
    id: 'notifications',
    title: 'Уведомления',
    description: 'Проверка профпроб, ответы и даты приёма',
    group: 'Аккаунт',
    href: '/student/notifications',
    keywords: 'уведомления оповещения сообщения события звонок центр новости',
    Icon: Bell,
    priority: 9,
  },
  {
    id: 'settings',
    title: 'Настройки',
    description: 'Тема оформления и каналы оповещений',
    group: 'Аккаунт',
    href: '/student/settings',
    keywords: 'настройки параметры тема тёмная светлая системная каналы push почта',
    Icon: Settings,
    priority: 9,
  },
];

function foldText(value: string): string {
  return value.toLowerCase().replace(/ё/g, 'е');
}

function mapLayout(value: string, table: Readonly<Record<string, string>>): string {
  let result = '';
  for (const ch of value) {
    result += table[ch] ?? ch;
  }
  return result;
}

function splitWords(value: string): string[] {
  return value
    .split(/[^a-zа-я0-9.]+/i)
    .map((part) => part.replace(/^\.+|\.+$/g, ''))
    .filter(Boolean);
}

function buildIndexedEntry(entry: SearchEntry): IndexedEntry {
  const normTitle = foldText(entry.title);
  const normMeta = foldText(`${entry.description} ${entry.group} ${entry.keywords}`);
  return {
    ...entry,
    normTitle,
    titleWords: splitWords(normTitle),
    normMeta,
    metaWords: splitWords(normMeta),
  };
}

const INDEXED_STATIC: readonly IndexedEntry[] = STATIC_ENTRIES.map(buildIndexedEntry);
const DEFAULT_SUGGESTIONS: readonly IndexedEntry[] = INDEXED_STATIC.slice(0, MAX_SUGGESTIONS_EMPTY);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object';
}

function extractDynamicEntries(
  dashboardData: unknown,
  roadmapData: unknown,
  achievementsData: unknown,
  specialtiesData: readonly StudentSpecialtySummary[] | undefined,
): IndexedEntry[] {
  const entries: IndexedEntry[] = [];
  const seenSpecialtyCodes = new Set<string>();
  const seenSteps = new Set<string>();
  const seenAchievements = new Set<string>();

  function pushSpecialty(codeRaw: string, titleRaw: string, idRaw: string, description: string) {
    const code = codeRaw.trim();
    const title = titleRaw.trim();
    const dedupeKey = code.toLowerCase();
    if (!code || !title || seenSpecialtyCodes.has(dedupeKey)) return;
    seenSpecialtyCodes.add(dedupeKey);
    const compactCode = code.replace(/\./g, '');
    entries.push(
      buildIndexedEntry({
        id: `spec-${idRaw || code}`,
        title: `${code} ${title}`,
        description,
        group: 'Специальность',
        href: `/student/specialties?code=${encodeURIComponent(code)}`,
        keywords: `${code} ${compactCode} специальность программа направление спо колледж`,
        Icon: GraduationCap,
        priority: 6,
      }),
    );
  }

  if (isRecord(dashboardData) && isRecord(dashboardData.goalSpecialty)) {
    const goal = dashboardData.goalSpecialty;
    if (typeof goal.code === 'string' && typeof goal.title === 'string') {
      const description =
        typeof goal.instituteName === 'string' && goal.instituteName.trim()
          ? goal.instituteName.trim()
          : typeof goal.organizationName === 'string' && goal.organizationName.trim()
            ? goal.organizationName.trim()
            : 'Целевая программа СПО';
      pushSpecialty(
        goal.code,
        goal.title,
        typeof goal.id === 'string' ? goal.id : goal.code,
        description,
      );
    }
  }

  if (Array.isArray(specialtiesData)) {
    for (const spec of specialtiesData) {
      if (!spec || typeof spec.code !== 'string' || typeof spec.title !== 'string') continue;
      const description =
        spec.level === 'COLLEGE' || spec.level === 'SPO' ? 'Программа СПО ГУАП' : 'Программа ГУАП';
      pushSpecialty(spec.code, spec.title, spec.id, description);
    }
  }

  const stepSources = [
    isRecord(roadmapData) ? roadmapData.steps : undefined,
    isRecord(dashboardData) && isRecord(dashboardData.roadmap)
      ? dashboardData.roadmap.steps
      : undefined,
  ];

  for (const source of stepSources) {
    if (!Array.isArray(source)) continue;
    for (const raw of source) {
      if (!isRecord(raw) || typeof raw.title !== 'string') continue;
      const title = raw.title.trim();
      const key = typeof raw.id === 'string' && raw.id ? raw.id : title;
      if (!title || seenSteps.has(key)) continue;
      seenSteps.add(key);
      const description =
        typeof raw.description === 'string' && raw.description.trim()
          ? raw.description.trim()
          : 'Контрольная точка траектории';
      const targetRoute =
        typeof raw.targetRoute === 'string' && raw.targetRoute.trim()
          ? mapRoadmapTargetToWebRoute(raw.targetRoute)
          : '/student/roadmap';
      entries.push(
        buildIndexedEntry({
          id: `step-${key}`,
          title,
          description,
          group: 'Этап маршрута',
          href: targetRoute,
          keywords: 'этап шаг маршрут контрольная точка',
          Icon: MapIcon,
          priority: 4,
        }),
      );
    }
  }

  const achievementSources = [
    isRecord(achievementsData) ? achievementsData.achievements : undefined,
    isRecord(dashboardData) ? dashboardData.achievements : undefined,
  ];

  for (const source of achievementSources) {
    if (!Array.isArray(source)) continue;
    for (const raw of source) {
      if (!isRecord(raw) || typeof raw.title !== 'string') continue;
      const title = raw.title.trim();
      const key = typeof raw.id === 'string' && raw.id ? raw.id : title;
      if (!title || seenAchievements.has(key)) continue;
      seenAchievements.add(key);
      const description =
        typeof raw.subtitle === 'string' && raw.subtitle.trim()
          ? raw.subtitle.trim()
          : 'Награда в траектории ГУАП';
      entries.push(
        buildIndexedEntry({
          id: `ach-${key}`,
          title,
          description,
          group: 'Достижение',
          href: '/student/achievements',
          keywords: 'достижение награда бейдж опыт xp',
          Icon: Award,
          priority: 3,
        }),
      );
    }
  }

  return entries;
}

/**
 * Optimal string alignment (restricted Damerau-Levenshtein) bounded by `maxDist`.
 * Returns edit distance when <= `maxDist`, otherwise `maxDist + 1`.
 */
function boundedEditDistance(a: string, b: string, maxDist: number): number {
  const lenA = a.length;
  const lenB = b.length;
  if (Math.abs(lenA - lenB) > maxDist) return maxDist + 1;
  if (a === b) return 0;
  if (lenA === 0) return lenB;
  if (lenB === 0) return lenA;

  let prevPrev = new Array<number>(lenB + 1).fill(0);
  let prev = Array.from({ length: lenB + 1 }, (_, index) => index);
  let curr = new Array<number>(lenB + 1).fill(0);

  for (let i = 1; i <= lenA; i += 1) {
    curr[0] = i;
    let rowMin = i;
    const chA = a.charCodeAt(i - 1);
    for (let j = 1; j <= lenB; j += 1) {
      const chB = b.charCodeAt(j - 1);
      const cost = chA === chB ? 0 : 1;
      const deletion = (prev[j] ?? maxDist + 1) + 1;
      const insertion = (curr[j - 1] ?? maxDist + 1) + 1;
      const substitution = (prev[j - 1] ?? maxDist + 1) + cost;
      let best = Math.min(deletion, insertion, substitution);

      if (i > 1 && j > 1 && chA === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === chB) {
        best = Math.min(best, (prevPrev[j - 2] ?? maxDist + 1) + 1);
      }

      curr[j] = best;
      if (best < rowMin) rowMin = best;
    }
    if (rowMin > maxDist) return maxDist + 1;
    const recycled = prevPrev;
    prevPrev = prev;
    prev = curr;
    curr = recycled;
  }

  return prev[lenB] ?? maxDist + 1;
}

function bestFuzzyDistance(token: string, words: readonly string[]): number | null {
  if (token.length < 4) return null;
  const maxDist = token.length >= 8 ? 2 : 1;
  let best = maxDist + 1;

  for (const word of words) {
    if (word.length < 3) continue;
    const fullDist = boundedEditDistance(token, word, maxDist);
    if (fullDist < best) best = fullDist;
    if (best === 1 && maxDist === 1) return 1;

    if (token.length >= 5 && word.length > token.length + 1) {
      const prefixDist = boundedEditDistance(token, word.slice(0, token.length + 1), 1);
      if (prefixDist <= 1 && prefixDist < best) best = prefixDist;
    }
  }

  return best <= maxDist ? best : null;
}

function scoreToken(token: string, entry: IndexedEntry): number {
  if (!token) return 0;

  for (const word of entry.titleWords) {
    if (word === token) return 96;
    if (word.startsWith(token)) return 80;
  }
  if (entry.normTitle.includes(token)) return 64;

  for (const word of entry.metaWords) {
    if (word === token) return 54;
    if (word.startsWith(token)) return 46;
  }
  if (entry.normMeta.includes(token)) return 34;

  const titleFuzzy = bestFuzzyDistance(token, entry.titleWords);
  if (titleFuzzy === 1) return 44;
  if (titleFuzzy === 2) return 26;

  const metaFuzzy = bestFuzzyDistance(token, entry.metaWords);
  if (metaFuzzy === 1) return 30;
  if (metaFuzzy === 2) return 18;

  return 0;
}

function buildQueryVariants(
  rawQuery: string,
): Array<{ full: string; tokens: string[]; penalty: number }> {
  const folded = foldText(rawQuery.trim());
  if (!folded) return [];

  const candidates = [
    { text: folded, penalty: 0 },
    { text: foldText(mapLayout(folded, EN_TO_RU)), penalty: 10 },
    { text: foldText(mapLayout(folded, RU_TO_EN)), penalty: 12 },
  ];

  const seen = new Set<string>();
  const variants: Array<{ full: string; tokens: string[]; penalty: number }> = [];
  for (const candidate of candidates) {
    const tokens = splitWords(candidate.text);
    const key = tokens.join(' ');
    if (tokens.length === 0 || seen.has(key)) continue;
    seen.add(key);
    variants.push({ full: candidate.text, tokens, penalty: candidate.penalty });
  }
  return variants;
}

function scoreEntry(
  entry: IndexedEntry,
  variants: ReadonlyArray<{ full: string; tokens: string[]; penalty: number }>,
): number {
  let bestScore = 0;

  for (const variant of variants) {
    let total = 0;
    let allMatched = true;

    for (const token of variant.tokens) {
      const tokenScore = scoreToken(token, entry);
      if (tokenScore === 0) {
        allMatched = false;
        break;
      }
      total += tokenScore;
    }

    if (!allMatched) continue;

    if (entry.normTitle === variant.full) total += 160;
    else if (entry.normTitle.startsWith(variant.full)) total += 110;
    else if (entry.normTitle.includes(variant.full)) total += 50;

    const adjusted = Math.max(1, total - variant.penalty) + entry.priority;
    if (adjusted > bestScore) bestScore = adjusted;
  }

  return bestScore;
}

function renderHighlightedTitle(title: string, terms: readonly string[]): ReactNode {
  if (terms.length === 0) return title;
  const folded = foldText(title);
  const ranges: HighlightRange[] = [];

  for (const term of terms) {
    if (term.length < 2) continue;
    let cursor = 0;
    while (cursor < folded.length) {
      const idx = folded.indexOf(term, cursor);
      if (idx === -1) break;
      ranges.push({ start: idx, end: idx + term.length });
      cursor = idx + term.length;
    }
  }

  if (ranges.length === 0) return title;

  ranges.sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: HighlightRange[] = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (!last || range.start > last.end) {
      merged.push({ ...range });
    } else if (range.end > last.end) {
      last.end = range.end;
    }
  }

  const nodes: ReactNode[] = [];
  let offset = 0;
  for (const range of merged) {
    if (range.start > offset) {
      nodes.push(<Fragment key={`t-${offset}`}>{title.slice(offset, range.start)}</Fragment>);
    }
    nodes.push(
      <mark key={`m-${range.start}`} className="sd-search-mark">
        {title.slice(range.start, range.end)}
      </mark>,
    );
    offset = range.end;
  }
  if (offset < title.length) {
    nodes.push(<Fragment key={`t-${offset}`}>{title.slice(offset)}</Fragment>);
  }
  return nodes;
}

type SearchPhase = 'closed' | 'entering' | 'opening' | 'open' | 'closing';

const OPEN_SETTLE_MS = 230;
const CLOSE_DURATION_MS = 170;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export interface StudentCommandSearchProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  onBeforeOpen?: () => void;
}

export function StudentCommandSearch({
  open,
  onOpenChange,
  onBeforeOpen,
}: StudentCommandSearchProps) {
  const navigate = useNavigate();
  const panelId = useId();
  const listId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const immediateCloseRef = useRef(false);
  const wasOpenRef = useRef(open);
  const [query, setQuery] = useState('');
  const [closingLabel, setClosingLabel] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [phase, setPhase] = useState<SearchPhase>(open ? 'open' : 'closed');

  // Reuses the shared specialty catalog cached on /student (0 duplicate requests) and loads lazily on other routes.
  const specialtiesQuery = useQuery<StudentSpecialtySummary[]>({
    queryKey: studentExtrasQueryKeys.specialties,
    queryFn: ({ signal }) => studentDashboardExtras.listSpecialties(signal),
    enabled: open,
    retry: false,
    staleTime: 5 * 60_000,
  });

  // Read-only cache subscriptions so search indexes target specialty, roadmap steps & achievements with zero extra fetches.
  const cachedDashboard = useQuery<unknown>({
    queryKey: studentQueryKeys.dashboard,
    queryFn: skipToken,
  });
  const cachedRoadmap = useQuery<unknown>({
    queryKey: studentQueryKeys.roadmap,
    queryFn: skipToken,
  });
  const cachedAchievements = useQuery<unknown>({
    queryKey: studentQueryKeys.achievements,
    queryFn: skipToken,
  });

  const allEntries = useMemo(() => {
    const dynamic = extractDynamicEntries(
      cachedDashboard.data,
      cachedRoadmap.data,
      cachedAchievements.data,
      specialtiesQuery.data,
    );
    return dynamic.length > 0 ? [...INDEXED_STATIC, ...dynamic] : INDEXED_STATIC;
  }, [cachedAchievements.data, cachedDashboard.data, cachedRoadmap.data, specialtiesQuery.data]);

  const variants = useMemo(() => buildQueryVariants(query), [query]);

  const highlightTerms = useMemo(() => {
    const unique = new Set<string>();
    for (const variant of variants) {
      for (const token of variant.tokens) {
        if (token.length >= 2) unique.add(token);
      }
    }
    return [...unique];
  }, [variants]);

  const trimmedQuery = query.trim();

  const results = useMemo<readonly IndexedEntry[]>(() => {
    if (!trimmedQuery) return DEFAULT_SUGGESTIONS;
    if (variants.length === 0) return [];
    const scored: Array<{ entry: IndexedEntry; score: number }> = [];
    for (const entry of allEntries) {
      const score = scoreEntry(entry, variants);
      if (score > 0) scored.push({ entry, score });
    }
    scored.sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title, 'ru'));
    return scored.slice(0, MAX_RESULTS_QUERY).map((item) => item.entry);
  }, [allEntries, trimmedQuery, variants]);

  const safeIndex = results.length === 0 ? -1 : Math.min(activeIndex, results.length - 1);
  const activeItem = safeIndex >= 0 ? results[safeIndex] : undefined;

  useEffect(() => {
    const prevOpen = wasOpenRef.current;
    wasOpenRef.current = open;
    const reduced = prefersReducedMotion();

    if (open) {
      immediateCloseRef.current = false;
      setClosingLabel('');
      inputRef.current?.focus({ preventScroll: true });

      let outerFrame = 0;
      let innerFrame = 0;
      let settleTimer = 0;

      if (reduced) {
        setPhase('open');
      } else {
        setPhase('entering');
        outerFrame = window.requestAnimationFrame(() => {
          innerFrame = window.requestAnimationFrame(() => {
            setPhase('opening');
            settleTimer = window.setTimeout(() => {
              setPhase('open');
            }, OPEN_SETTLE_MS);
          });
        });
      }

      function handleOutsideMouseDown(event: MouseEvent) {
        if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
          onOpenChange(false);
        }
      }

      document.addEventListener('mousedown', handleOutsideMouseDown);
      return () => {
        window.cancelAnimationFrame(outerFrame);
        window.cancelAnimationFrame(innerFrame);
        window.clearTimeout(settleTimer);
        document.removeEventListener('mousedown', handleOutsideMouseDown);
      };
    }

    setQuery('');
    setActiveIndex(0);

    if (!prevOpen || reduced || immediateCloseRef.current) {
      immediateCloseRef.current = false;
      setPhase('closed');
      return;
    }

    setPhase('closing');
    const closeTimer = window.setTimeout(() => {
      setPhase('closed');
      setClosingLabel('');
    }, CLOSE_DURATION_MS);

    return () => {
      window.clearTimeout(closeTimer);
    };
  }, [onOpenChange, open]);

  function closeAndRestoreFocus() {
    setClosingLabel(query);
    setQuery('');
    setActiveIndex(0);
    onOpenChange(false);
    window.requestAnimationFrame(() => {
      triggerRef.current?.focus({ preventScroll: true });
    });
  }

  function selectEntry(entry: IndexedEntry) {
    immediateCloseRef.current = true;
    setClosingLabel('');
    setQuery('');
    setActiveIndex(0);
    onOpenChange(false);
    navigate(entry.href);
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeAndRestoreFocus();
      return;
    }
    if (results.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setActiveIndex(results.length - 1);
    } else if (event.key === 'Enter' && safeIndex >= 0) {
      const chosen = results[safeIndex];
      if (chosen) {
        event.preventDefault();
        selectEntry(chosen);
      }
    }
  }

  const activePhase: SearchPhase = open
    ? phase === 'closed' || phase === 'closing'
      ? 'entering'
      : phase
    : phase;
  const showClosingShell = !open && activePhase === 'closing';

  return (
    <div className="sd-search" data-open={open ? 'true' : undefined} ref={containerRef}>
      {!open && (
        <button
          ref={triggerRef}
          type="button"
          className="sd-icon-btn"
          aria-label="Поиск по кабинету"
          aria-expanded={false}
          aria-controls={panelId}
          onClick={() => {
            onBeforeOpen?.();
            onOpenChange(true);
          }}
        >
          <Search size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      )}

      {open && (
        <div className="sd-search-field-wrap" data-phase={activePhase}>
          <div className="sd-search-bar" data-phase={activePhase}>
            <Search
              size={16}
              strokeWidth={1.75}
              className="sd-search-bar-icon"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="search"
              name="student-search"
              autoComplete="off"
              spellCheck={false}
              className="sd-search-input"
              role="combobox"
              aria-label="Поиск по кабинету"
              aria-expanded={true}
              aria-autocomplete="list"
              aria-controls={listId}
              aria-activedescendant={activeItem ? `${listId}-${activeItem.id}` : undefined}
              placeholder="Поиск…"
              value={query}
              onChange={(event) => {
                const next = event.target.value;
                setQuery(next);
                setClosingLabel(next);
                setActiveIndex(0);
              }}
              onKeyDown={handleInputKeyDown}
            />
            <button
              type="button"
              className="sd-search-close"
              aria-label="Закрыть поиск"
              onClick={closeAndRestoreFocus}
            >
              <X size={16} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          <div
            id={panelId}
            className="sd-search-dropdown sd-search-listbox"
            data-phase={activePhase}
          >
            {results.length === 0 ? (
              <div className="sd-search-empty" role="status">
                <span>Ничего не найдено по запросу «{trimmedQuery}»</span>
              </div>
            ) : (
              <ul
                id={listId}
                role="listbox"
                aria-label="Результаты поиска"
                className="sd-search-list"
              >
                {results.map((item, index) => {
                  const isActive = index === safeIndex;
                  const { Icon } = item;
                  return (
                    <li
                      key={item.id}
                      id={`${listId}-${item.id}`}
                      role="option"
                      aria-selected={isActive}
                      className="sd-search-item"
                      data-active={isActive ? 'true' : undefined}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => selectEntry(item)}
                    >
                      <span className="sd-search-item-icon" aria-hidden="true">
                        <Icon size={16} strokeWidth={1.75} />
                      </span>
                      <span className="sd-search-item-copy">
                        <span className="sd-search-item-title">
                          {trimmedQuery
                            ? renderHighlightedTitle(item.title, highlightTerms)
                            : item.title}
                        </span>
                        <span className="sd-search-item-desc">{item.description}</span>
                      </span>
                      <span className="sd-search-group">{item.group}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {showClosingShell && (
        <div className="sd-search-field-wrap" data-phase="closing" aria-hidden="true">
          <div className="sd-search-bar" data-phase="closing">
            <Search size={16} strokeWidth={1.75} className="sd-search-bar-icon" />
            <span className="sd-search-closing-text">{closingLabel || 'Поиск…'}</span>
            <span className="sd-search-close">
              <X size={16} strokeWidth={1.75} />
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
