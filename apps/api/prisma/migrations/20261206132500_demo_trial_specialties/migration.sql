-- Add the missing constructor options to the seeded GUAP catalog.
INSERT INTO specialties (
  id,
  organization_id,
  code,
  title,
  level,
  institute_name,
  duration_years,
  required_exams,
  key_skills,
  average_junior_salary_rub,
  is_active,
  updated_at
)
SELECT
  v.id,
  o.id,
  v.code,
  v.title,
  v.level,
  v.institute_name,
  v.duration_years,
  v.required_exams,
  v.key_skills,
  v.average_junior_salary_rub,
  true,
  NOW()
FROM organizations AS o
JOIN (
  VALUES
    (
      'cdaef27a-be0f-49f8-85c8-cf9f1fa69a1f'::uuid,
      '15.02.10'::varchar,
      'Мехатроника и робототехника'::varchar,
      'SPO'::specialty_level_enum,
      'Факультет СПО — Колледж ГУАП'::varchar,
      '4'::numeric,
      '["Конкурс аттестатов (средний балл 3.00–5.00)"]'::jsonb,
      '["Мехатроника и робототехника", "Электроника и навигация", "Алгоритмы и программирование", "Системное проектирование"]'::jsonb,
      '82000'::int
    ),
    (
      '4610ec24-0b67-40a0-847f-ce637e5b0726'::uuid,
      '27.02.07'::varchar,
      'Управление качеством продукции и систем'::varchar,
      'SPO'::specialty_level_enum,
      'Факультет СПО — Колледж ГУАП'::varchar,
      '3'::numeric,
      '["Конкурс аттестатов (средний балл 3.00–5.00)"]'::jsonb,
      '["Управление качеством", "Аналитическое мышление", "Командная работа", "Системное проектирование"]'::jsonb,
      '72000'::int
    )
) AS v (
  id,
  code,
  title,
  level,
  institute_name,
  duration_years,
  required_exams,
  key_skills,
  average_junior_salary_rub
) ON TRUE
WHERE o.id = '3bbc0b4a-75dc-4edb-89d9-97c3232a8017'::uuid
  AND NOT EXISTS (
    SELECT 1
    FROM specialties AS s
    WHERE s.organization_id = o.id
      AND s.code = v.code
      AND s.level = v.level
  )
ON CONFLICT (id) DO NOTHING;
