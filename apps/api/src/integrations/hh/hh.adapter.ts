import { Injectable, Logger } from '@nestjs/common';
import type { VacancyEmployment, VacancyFormat } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

export interface HhVacancySalaryRaw {
  from?: number | null;
  to?: number | null;
  currency?: string | null;
  gross?: boolean | null;
}

export interface HhVacancyItemRaw {
  id: string;
  name: string;
  employer?: { name?: string | null } | null;
  area?: { name?: string | null } | null;
  salary?: HhVacancySalaryRaw | null;
  schedule?: { id?: string | null } | null;
  employment?: { id?: string | null } | null;
  experience?: { id?: string | null } | null;
  alternate_url?: string | null;
  published_at?: string | null;
  key_skills?: Array<{ name?: string | null }> | null;
  snippet?: { requirement?: string | null; responsibility?: string | null } | null;
}

export interface HhSearchResponseRaw {
  items?: HhVacancyItemRaw[];
  found?: number;
  pages?: number;
  page?: number;
}

export interface NormalizedMarketVacancy {
  source: 'HH_RU' | 'PARTNER';
  externalId: string;
  title: string;
  employerName: string;
  city: string;
  format: VacancyFormat;
  employmentType: VacancyEmployment;
  salaryFromRub: number | null;
  salaryToRub: number | null;
  specialtyCodes: string[];
  requiredSkills: string[];
  externalUrl: string | null;
  publishedAt: Date;
}

export interface MarketTrackSummary {
  track: string;
  demandIndex: number;
  juniorSalaryRub: number;
  middleSalaryRub: number;
  yoyGrowthPercent: number;
}

export interface HhMarketFetchResult {
  region: string;
  specialtyCode: string | null;
  source: 'HH_RU_LIVE' | 'POSTGRES_SNAPSHOT_FALLBACK';
  isFallback: boolean;
  fallbackReason?: string;
  snapshotDate: Date;
  totalFound: number;
  juniorSalaryRub: number;
  middleSalaryRub: number;
  demandIndex: number;
  topSkills: Array<{ skill: string; count: number }>;
  tracks: MarketTrackSummary[];
  vacancies: NormalizedMarketVacancy[];
}

export interface HhSearchQuery {
  searchText: string;
  region?: string;
  specialtyCode?: string;
  perPage?: number;
  maxRetries?: number;
  timeoutMs?: number;
  retryDelayMs?: number;
}

const HH_AREA_IDS: Readonly<Record<string, string>> = {
  'санкт-петербург': '2',
  спб: '2',
  москва: '1',
  россия: '113',
};

const SKILL_KEYWORDS: ReadonlyArray<{ token: string; label: string }> = [
  { token: 'typescript', label: 'TypeScript' },
  { token: 'python', label: 'Python' },
  { token: 'c++', label: 'C++' },
  { token: 'sql', label: 'SQL' },
  { token: 'linux', label: 'Linux' },
  { token: 'docker', label: 'Docker' },
  { token: 'stm32', label: 'STM32 / Embedded' },
  { token: 'информационная безопасность', label: 'Информационная безопасность' },
  { token: 'soc', label: 'SOC / SIEM' },
  { token: 'алгоритм', label: 'Алгоритмы' },
];

@Injectable()
export class HhAdapter {
  private readonly logger = new Logger(HhAdapter.name);
  private readonly baseUrl: string;
  private readonly userAgent: string;
  private lastRequestTimestamp = 0;
  private readonly minRequestIntervalMs = 200;

  constructor(private readonly prisma: PrismaService) {
    this.baseUrl = (process.env.HH_API_BASE_URL ?? 'https://api.hh.ru').replace(/\/+$/, '');
    this.userAgent =
      process.env.HH_API_USER_AGENT ?? 'CareerNavigatorGUAP/2.0 (career-nav@example.org)';
  }

  getUserAgent(): string {
    return this.userAgent;
  }

  async fetchMarketDataWithFallback(query: HhSearchQuery): Promise<HhMarketFetchResult> {
    const region = (query.region ?? 'Санкт-Петербург').trim() || 'Санкт-Петербург';
    const specialtyCode = query.specialtyCode ?? null;

    try {
      const response = await this.requestHhVacancies(query, region);
      const items = Array.isArray(response.items) ? response.items : [];
      const normalizedVacancies = items.map((item) =>
        this.normalizeVacancy(item, region, specialtyCode),
      );
      const aggregated = this.aggregateSalariesAndSkills(
        items,
        normalizedVacancies,
        response.found ?? normalizedVacancies.length,
        specialtyCode,
      );

      return {
        region,
        specialtyCode,
        source: 'HH_RU_LIVE',
        isFallback: false,
        snapshotDate: new Date(),
        totalFound: response.found ?? normalizedVacancies.length,
        juniorSalaryRub: aggregated.juniorSalaryRub,
        middleSalaryRub: aggregated.middleSalaryRub,
        demandIndex: aggregated.demandIndex,
        topSkills: aggregated.topSkills,
        tracks: aggregated.tracks,
        vacancies: normalizedVacancies,
      };
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'hh.ru request failed';
      this.logger.warn(
        `hh.ru API unavailable for region="${region}" specialty="${specialtyCode ?? 'ALL'}"; falling back to PostgreSQL snapshot: ${reason}`,
      );
      return this.loadPostgresSnapshotFallback(region, specialtyCode, reason);
    }
  }

  private async requestHhVacancies(
    query: HhSearchQuery,
    region: string,
  ): Promise<HhSearchResponseRaw> {
    const maxRetries = query.maxRetries ?? 2;
    const timeoutMs = query.timeoutMs ?? 5000;
    const baseRetryDelayMs = query.retryDelayMs ?? (process.env.NODE_ENV === 'test' ? 10 : 350);
    const areaId = HH_AREA_IDS[region.toLowerCase()] ?? '2';
    const perPage = Math.min(Math.max(query.perPage ?? 20, 1), 50);

    const url = new URL(`${this.baseUrl}/vacancies`);
    url.searchParams.set('text', query.searchText);
    url.searchParams.set('area', areaId);
    url.searchParams.set('per_page', String(perPage));
    url.searchParams.set('only_with_salary', 'false');

    let lastError: Error = new Error('hh.ru request failed');

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      await this.respectRateLimitSpacing();

      const controller = new AbortController();
      const timeoutHandle = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const res = await fetch(url.toString(), {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            'User-Agent': this.userAgent,
            'HH-User-Agent': this.userAgent,
          },
          signal: controller.signal,
        });

        clearTimeout(timeoutHandle);

        if (res.status === 429 || res.status >= 500) {
          const retryAfterHeader = res.headers?.get?.('retry-after');
          const retryAfterMs = retryAfterHeader
            ? Math.min(Number.parseInt(retryAfterHeader, 10) * 1000, 2000)
            : baseRetryDelayMs * Math.pow(2, attempt);
          lastError = new Error(`hh.ru HTTP ${res.status}`);

          if (attempt < maxRetries) {
            await this.sleep(Number.isFinite(retryAfterMs) ? retryAfterMs : baseRetryDelayMs);
            continue;
          }
          throw lastError;
        }

        if (!res.ok) {
          throw new Error(`hh.ru non-retryable HTTP ${res.status}`);
        }

        return (await res.json()) as HhSearchResponseRaw;
      } catch (err) {
        clearTimeout(timeoutHandle);
        lastError = err instanceof Error ? err : new Error('Unknown hh.ru fetch failure');
        if (attempt < maxRetries) {
          await this.sleep(baseRetryDelayMs * Math.pow(2, attempt));
          continue;
        }
      }
    }

    throw lastError;
  }

  private async loadPostgresSnapshotFallback(
    region: string,
    specialtyCode: string | null,
    reason: string,
  ): Promise<HhMarketFetchResult> {
    const latestSnapshot = await this.prisma.marketAnalyticsSnapshot.findFirst({
      where: { region },
      orderBy: { snapshotDate: 'desc' },
    });

    const cachedVacanciesRaw = await this.prisma.vacancyCache.findMany({
      where: {
        isActive: true,
        city: region,
      },
      orderBy: { publishedAt: 'desc' },
      take: 25,
    });

    const filteredVacancies = cachedVacanciesRaw
      .map((v): NormalizedMarketVacancy => {
        const codes = Array.isArray(v.specialtyCodes)
          ? v.specialtyCodes.filter((c): c is string => typeof c === 'string')
          : [];
        const skills = Array.isArray(v.requiredSkills)
          ? v.requiredSkills.filter((s): s is string => typeof s === 'string')
          : [];
        return {
          source: v.source === 'PARTNER' ? 'PARTNER' : 'HH_RU',
          externalId: v.externalId,
          title: v.title,
          employerName: v.employerName,
          city: v.city,
          format: v.format,
          employmentType: v.employmentType,
          salaryFromRub: v.salaryFromRub,
          salaryToRub: v.salaryToRub,
          specialtyCodes: codes,
          requiredSkills: skills,
          externalUrl: v.externalUrl,
          publishedAt: v.publishedAt,
        };
      })
      .filter((v) => !specialtyCode || v.specialtyCodes.includes(specialtyCode));

    const tracks = this.parseSnapshotTracks(latestSnapshot?.topDemandTracks);
    const primaryTrack = tracks[0];

    const skillCounter = new Map<string, number>();
    for (const v of filteredVacancies) {
      for (const skill of v.requiredSkills) {
        skillCounter.set(skill, (skillCounter.get(skill) ?? 0) + 1);
      }
    }

    const topSkills = [...skillCounter.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([skill, count]) => ({ skill, count }));

    return {
      region,
      specialtyCode,
      source: 'POSTGRES_SNAPSHOT_FALLBACK',
      isFallback: true,
      fallbackReason: reason,
      snapshotDate: latestSnapshot?.snapshotDate ?? new Date('2026-12-01T00:00:00.000Z'),
      totalFound: filteredVacancies.length,
      juniorSalaryRub: primaryTrack?.juniorSalaryRub ?? 115_000,
      middleSalaryRub: primaryTrack?.middleSalaryRub ?? 210_000,
      demandIndex: primaryTrack?.demandIndex ?? 85,
      topSkills,
      tracks,
      vacancies: filteredVacancies,
    };
  }

  private normalizeVacancy(
    raw: HhVacancyItemRaw,
    fallbackCity: string,
    specialtyCode: string | null,
  ): NormalizedMarketVacancy {
    const scheduleId = raw.schedule?.id ?? 'fullDay';
    const format: VacancyFormat =
      scheduleId === 'remote' ? 'REMOTE' : scheduleId === 'flexible' ? 'HYBRID' : 'OFFICE';

    const employmentId = raw.employment?.id ?? '';
    const experienceId = raw.experience?.id ?? '';
    const employmentType: VacancyEmployment =
      employmentId === 'probation' || experienceId === 'noExperience'
        ? 'INTERNSHIP'
        : employmentId === 'part'
          ? 'PART_TIME'
          : 'FULL_TIME';

    const { fromRub, toRub } = this.normalizeRubSalary(raw.salary);
    const extractedSkills = this.extractVacancySkills(raw);

    return {
      source: 'HH_RU',
      externalId: String(raw.id),
      title: raw.name?.trim() || 'Инженер-стажёр',
      employerName: raw.employer?.name?.trim() || 'Технологическая компания',
      city: raw.area?.name?.trim() || fallbackCity,
      format,
      employmentType,
      salaryFromRub: fromRub,
      salaryToRub: toRub,
      specialtyCodes: specialtyCode ? [specialtyCode] : ['09.03.04', '09.03.01'],
      requiredSkills: extractedSkills,
      externalUrl: raw.alternate_url ?? null,
      publishedAt: raw.published_at ? new Date(raw.published_at) : new Date(),
    };
  }

  private normalizeRubSalary(salary?: HhVacancySalaryRaw | null): {
    fromRub: number | null;
    toRub: number | null;
  } {
    if (!salary) {
      return { fromRub: null, toRub: null };
    }
    const currency = (salary.currency ?? 'RUR').toUpperCase();
    if (currency !== 'RUR' && currency !== 'RUB') {
      return { fromRub: null, toRub: null };
    }
    const netFactor = salary.gross ? 0.87 : 1;
    const fromRub =
      typeof salary.from === 'number' && salary.from > 0
        ? Math.round(salary.from * netFactor)
        : null;
    const toRub =
      typeof salary.to === 'number' && salary.to > 0 ? Math.round(salary.to * netFactor) : null;

    return { fromRub, toRub };
  }

  private extractVacancySkills(raw: HhVacancyItemRaw): string[] {
    const explicit = (raw.key_skills ?? [])
      .map((s) => s.name?.trim())
      .filter((s): s is string => Boolean(s));

    if (explicit.length > 0) {
      return explicit.slice(0, 8);
    }

    const combinedText =
      `${raw.name ?? ''} ${raw.snippet?.requirement ?? ''} ${raw.snippet?.responsibility ?? ''}`.toLowerCase();
    const matched = SKILL_KEYWORDS.filter((entry) => combinedText.includes(entry.token)).map(
      (entry) => entry.label,
    );

    return matched.length > 0 ? matched.slice(0, 6) : ['PROG', 'ALGO'];
  }

  private aggregateSalariesAndSkills(
    rawItems: HhVacancyItemRaw[],
    normalized: NormalizedMarketVacancy[],
    totalFound: number,
    specialtyCode: string | null,
  ): {
    juniorSalaryRub: number;
    middleSalaryRub: number;
    demandIndex: number;
    topSkills: Array<{ skill: string; count: number }>;
    tracks: MarketTrackSummary[];
  } {
    const midpoints: number[] = [];
    const skillCounts = new Map<string, number>();

    for (let i = 0; i < normalized.length; i += 1) {
      const v = normalized[i]!;
      const from = v.salaryFromRub;
      const to = v.salaryToRub;
      if (from !== null && to !== null) {
        midpoints.push(Math.round((from + to) / 2));
      } else if (from !== null) {
        midpoints.push(from);
      } else if (to !== null) {
        midpoints.push(to);
      }

      for (const skill of v.requiredSkills) {
        skillCounts.set(skill, (skillCounts.get(skill) ?? 0) + 1);
      }

      const rawSkills = rawItems[i]?.key_skills ?? [];
      for (const ks of rawSkills) {
        const name = ks.name?.trim();
        if (name) {
          skillCounts.set(name, (skillCounts.get(name) ?? 0) + 1);
        }
      }
    }

    midpoints.sort((a, b) => a - b);

    const juniorSalaryRub =
      midpoints.length > 0 ? midpoints[Math.floor(midpoints.length * 0.25)]! : 110_000;
    const middleSalaryRub =
      midpoints.length > 0
        ? midpoints[Math.min(midpoints.length - 1, Math.floor(midpoints.length * 0.7))]!
        : 210_000;

    const demandIndex = Math.min(
      99,
      Math.max(60, Math.round(65 + Math.log10(totalFound + 1) * 10)),
    );

    const topSkills = [...skillCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([skill, count]) => ({ skill, count }));

    const tracks: MarketTrackSummary[] = [
      {
        track: specialtyCode
          ? `Специальность ${specialtyCode}`
          : 'Информационные технологии и инженерия ГУАП',
        demandIndex,
        juniorSalaryRub,
        middleSalaryRub: Math.max(middleSalaryRub, juniorSalaryRub + 55_000),
        yoyGrowthPercent: 17,
      },
    ];

    return {
      juniorSalaryRub,
      middleSalaryRub: Math.max(middleSalaryRub, juniorSalaryRub + 55_000),
      demandIndex,
      topSkills,
      tracks,
    };
  }

  private parseSnapshotTracks(rawJson: unknown): MarketTrackSummary[] {
    if (!Array.isArray(rawJson)) {
      return [
        {
          track: 'Программная инженерия',
          demandIndex: 92,
          juniorSalaryRub: 125_000,
          middleSalaryRub: 225_000,
          yoyGrowthPercent: 18,
        },
      ];
    }

    const parsed: MarketTrackSummary[] = [];
    for (const item of rawJson) {
      if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        parsed.push({
          track: typeof rec.track === 'string' ? rec.track : 'Инженерное направление',
          demandIndex: typeof rec.demandIndex === 'number' ? rec.demandIndex : 88,
          juniorSalaryRub: typeof rec.juniorSalaryRub === 'number' ? rec.juniorSalaryRub : 120_000,
          middleSalaryRub: typeof rec.middleSalaryRub === 'number' ? rec.middleSalaryRub : 215_000,
          yoyGrowthPercent: typeof rec.yoyGrowthPercent === 'number' ? rec.yoyGrowthPercent : 16,
        });
      }
    }

    return parsed.length > 0
      ? parsed
      : [
          {
            track: 'Программная инженерия',
            demandIndex: 92,
            juniorSalaryRub: 125_000,
            middleSalaryRub: 225_000,
            yoyGrowthPercent: 18,
          },
        ];
  }

  private async respectRateLimitSpacing(): Promise<void> {
    if (process.env.NODE_ENV === 'test') {
      return;
    }
    const elapsed = Date.now() - this.lastRequestTimestamp;
    if (elapsed < this.minRequestIntervalMs) {
      await this.sleep(this.minRequestIntervalMs - elapsed);
    }
    this.lastRequestTimestamp = Date.now();
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
