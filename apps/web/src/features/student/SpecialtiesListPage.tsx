import { useQuery } from '@tanstack/react-query';
import { Bookmark, Calculator, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { diagnosticsRepository } from '@/services/diagnosticsRepository';
import { Badge, Button, Card, EmptyState, ErrorState, HeroBanner, Input, Skeleton } from '@/ui';
import { getAvailability, getSpecialtyPresentation } from './careerSpecialtyData';
import { SpecialtyQuota } from './SpecialtyQuota';

type PlacesFilter = 'all' | 'budget' | 'paid-only' | 'favorites';

export function SpecialtiesListPage() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<PlacesFilter>('all');
  const [favorites, setFavorites] = useState<ReadonlySet<string>>(() => new Set());
  const specialties = useQuery({
    queryKey: ['student', 'career', 'specialties'],
    queryFn: ({ signal }) => diagnosticsRepository.listSpecialties(signal),
  });

  const items = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('ru');
    return (specialties.data ?? []).filter((specialty) => {
      if (specialty.level !== 'SPO') return false;
      if (
        needle &&
        !`${specialty.code} ${specialty.title} ${specialty.keySkills.join(' ')}`
          .toLocaleLowerCase('ru')
          .includes(needle)
      )
        return false;
      if (filter === 'budget' && specialty.budgetPlaces === 0) return false;
      if (
        filter === 'paid-only' &&
        !(specialty.budgetPlaces === 0 && (specialty.paidSeats ?? 0) > 0)
      )
        return false;
      if (filter === 'favorites' && !favorites.has(specialty.id)) return false;
      return true;
    });
  }, [favorites, filter, query, specialties.data]);

  if (specialties.isLoading) {
    return (
      <div className="career-loading" aria-label="Загрузка специальностей">
        <Skeleton variant="block" />
        <Skeleton variant="block" />
      </div>
    );
  }
  if (specialties.isError) {
    return (
      <ErrorState
        title="Не удалось загрузить специальности"
        description="Проверьте соединение и попробуйте ещё раз."
        onRetry={() => void specialties.refetch()}
      />
    );
  }

  return (
    <div className="specialties-page">
      <HeroBanner
        image="college"
        title="Специальности Колледжа ГУАП"
        description="Реальные бюджетные и контрактные квоты — раздельно, без скрытых проходных баллов"
      >
        <Link className="ui-button" data-variant="secondary" to="/student/calculator">
          <Calculator size={17} aria-hidden="true" /> Проверить шансы
        </Link>
      </HeroBanner>

      <div className="specialties-toolbar">
        <Input
          label="Поиск специальности"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Код, название или навык"
          leadingIcon={<Search size={17} />}
        />
        <div className="career-filter-row" role="group" aria-label="Фильтр по местам">
          {(
            [
              ['all', 'Все'],
              ['budget', 'Есть бюджет'],
              ['paid-only', 'Только контракт'],
              ['favorites', 'Избранные'],
            ] as const
          ).map(([value, label]) => (
            <Button
              key={value}
              variant={filter === value ? 'primary' : 'secondary'}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>

      <p className="career-result-count">Найдено: {items.length}</p>
      {items.length === 0 ? (
        <EmptyState
          title="Ничего не найдено"
          description="Измените запрос или выберите другой фильтр."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setQuery('');
                setFilter('all');
              }}
            >
              Сбросить фильтры
            </Button>
          }
        />
      ) : (
        <div className="specialties-grid" data-testid="specialties-list">
          {items.map((specialty) => {
            const presentation = getSpecialtyPresentation(specialty);
            const availability = getAvailability(specialty);
            const favorite = favorites.has(specialty.id);
            return (
              <Card key={specialty.id} className="specialty-card">
                <div className="specialty-card__topline">
                  <Badge tone="brand">{specialty.code}</Badge>
                  {availability.label && (
                    <Badge tone={availability.tone}>{availability.label}</Badge>
                  )}
                  <Button
                    variant="quiet"
                    iconOnly
                    aria-label={favorite ? 'Удалить из избранного' : 'Добавить в избранное'}
                    aria-pressed={favorite}
                    onClick={() =>
                      setFavorites((current) => {
                        const next = new Set(current);
                        if (favorite) next.delete(specialty.id);
                        else next.add(specialty.id);
                        return next;
                      })
                    }
                  >
                    <Bookmark size={18} fill={favorite ? 'currentColor' : 'none'} />
                  </Button>
                </div>
                <h2>{specialty.title}</h2>
                <p>{presentation.description}</p>
                <SpecialtyQuota specialty={specialty} />
                <Link
                  className="specialty-card__link"
                  to={`/student/specialties/${encodeURIComponent(specialty.code)}`}
                >
                  Подробнее о программе
                </Link>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
