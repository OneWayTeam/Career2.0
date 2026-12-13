import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Calculator, FlaskConical } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { diagnosticsRepository } from '@/services/diagnosticsRepository';
import { Badge, Card, EmptyState, ErrorState, Skeleton } from '@/ui';
import { getSpecialtyPresentation } from './careerSpecialtyData';
import { SpecialtyQuota } from './SpecialtyQuota';

export function SpecialtyDetailPage() {
  const { specialtyId = '' } = useParams();
  const specialties = useQuery({
    queryKey: ['student', 'career', 'specialties'],
    queryFn: ({ signal }) => diagnosticsRepository.listSpecialties(signal),
  });
  if (specialties.isLoading) return <Skeleton variant="block" />;
  if (specialties.isError)
    return (
      <ErrorState
        title="Не удалось открыть программу"
        description="Повторите попытку."
        onRetry={() => void specialties.refetch()}
      />
    );
  const decoded = decodeURIComponent(specialtyId);
  const specialty = specialties.data?.find((item) => item.id === decoded || item.code === decoded);
  if (!specialty)
    return (
      <EmptyState
        title="Специальность не найдена"
        description="Вернитесь в каталог и выберите доступную программу."
        action={<Link to="/student/specialties">В каталог</Link>}
      />
    );
  const presentation = getSpecialtyPresentation(specialty);

  return (
    <article className="specialty-detail">
      <Link className="career-back-link" to="/student/specialties">
        <ArrowLeft size={17} /> Все специальности
      </Link>
      <header className="specialty-detail__hero">
        <div>
          <Badge tone="brand">{specialty.code}</Badge>
          <h2>{specialty.title}</h2>
          <p>{presentation.description}</p>
        </div>
        <SpecialtyQuota specialty={specialty} />
      </header>
      <div className="specialty-detail__columns">
        <Card>
          <h3>О программе</h3>
          <dl className="specialty-facts">
            <div>
              <dt>Уровень</dt>
              <dd>Среднее профессиональное образование</dd>
            </div>
            <div>
              <dt>Срок обучения</dt>
              <dd>{presentation.duration}</dd>
            </div>
            <div>
              <dt>Основа поступления</dt>
              <dd>Конкурс среднего балла аттестата</dd>
            </div>
          </dl>
        </Card>
        <Card>
          <h3>Что пригодится</h3>
          <ul className="specialty-skill-list">
            {specialty.keySkills.map((skill) => (
              <li key={skill}>{skill}</li>
            ))}
          </ul>
        </Card>
      </div>
      <Card className="specialty-trials">
        <h3>
          <FlaskConical size={20} /> Связанные профпробы
        </h3>
        <p>Попробуйте направление на практике до подачи документов.</p>
        <div>
          {specialty.keySkills.slice(0, 3).map((skill) => (
            <Link key={skill} to={`/student/trials?skill=${encodeURIComponent(skill)}`}>
              {skill}
            </Link>
          ))}
        </div>
      </Card>
      <Link
        className="ui-button specialty-detail__cta"
        data-variant="primary"
        to={`/student/calculator?specialty=${encodeURIComponent(specialty.code)}`}
      >
        <Calculator size={18} /> Проверить шансы в калькуляторе
      </Link>
    </article>
  );
}
