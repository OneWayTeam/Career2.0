import { matchLocalNavigationScript, normalizeNaviQuery } from '../naviLocalRouter';

describe('naviLocalRouter', () => {
  it('normalizes case, whitespace and terminal punctuation', () => {
    expect(normalizeNaviQuery('  ГДЕ   Калькулятор аттестата?!  ')).toBe(
      'где калькулятор аттестата',
    );
  });

  it('handles the first two identical navigation requests locally and escalates the third', () => {
    const prompt = 'Где калькулятор аттестата?';
    expect(matchLocalNavigationScript(prompt, 1)?.structuredPlan[0]?.actionRoute).toBe(
      'AdmissionCalculator',
    );
    expect(matchLocalNavigationScript(prompt, 2)).not.toBeNull();
    expect(matchLocalNavigationScript(prompt, 3)).toBeNull();
    expect(matchLocalNavigationScript(prompt, 4)).toBeNull();
  });

  it('covers navigation intents without adding vacancies', () => {
    const prompts = [
      'Открыть профпробы',
      'Хочу пройти диагностику',
      'Покажи специальности колледжа',
      'Где маршрут?',
      'Мои навыки',
      'Открыть настройки',
      'Покажи профиль',
      'Где уведомления?',
    ];
    for (const prompt of prompts) expect(matchLocalNavigationScript(prompt, 1)).not.toBeNull();
    expect(matchLocalNavigationScript('Где вакансии?', 1)).toBeNull();
  });
});
