import type { ApiErrorCode } from '@career-nav/api-contracts';
import type { OrgSubRole, UserRole } from '@career-nav/shared-types';
import {
  ORG_SUB_ROLE_DESCRIPTIONS,
  ORG_SUB_ROLE_LABELS,
  ROLE_LABELS,
  ru,
  type TranslationDictionary,
} from './ru';

export { ORG_SUB_ROLE_DESCRIPTIONS, ORG_SUB_ROLE_LABELS, ROLE_LABELS, ru };
export type { TranslationDictionary };

export function getRoleLabel(role: UserRole): string {
  return ROLE_LABELS[role];
}

export function getOrgSubRoleLabel(subRole: OrgSubRole): string {
  return ORG_SUB_ROLE_LABELS[subRole];
}

export function getErrorMessageByCode(code: ApiErrorCode): string {
  return ru.errors[code];
}

/**
 * Русская плюрализация числительных:
 * pluralizeRu(1, 'курс', 'курса', 'курсов') -> '1 курс'
 * pluralizeRu(2, 'курс', 'курса', 'курсов') -> '2 курса'
 * pluralizeRu(5, 'курс', 'курса', 'курсов') -> '5 курсов'
 */
export function pluralizeRu(
  count: number,
  one: string,
  few: string,
  many: string,
  includeCount: boolean = true,
): string {
  const abs = Math.abs(Math.trunc(count));
  const mod100 = abs % 100;
  const mod10 = abs % 10;

  let word: string;
  if (mod100 >= 11 && mod100 <= 14) {
    word = many;
  } else if (mod10 === 1) {
    word = one;
  } else if (mod10 >= 2 && mod10 <= 4) {
    word = few;
  } else {
    word = many;
  }

  return includeCount ? `${count} ${word}` : word;
}
