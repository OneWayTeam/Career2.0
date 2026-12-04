# Navigation Map — Career Navigator 2.0 (Mobile)

> **Движок навигации:** **React Navigation v7** (подробное обоснование — в [ADR-002-navigation.md](./DECISIONS/ADR-002-navigation.md)).  
> **Соответствие макетам:** 100% выровнено с [FIGMA_DESIGN_AUDIT.md](./FIGMA_DESIGN_AUDIT.md) и [FIGMA_SCREEN_INVENTORY.md](./FIGMA_SCREEN_INVENTORY.md).

---

## 1. Корневой роутер и Protected Route Guards

`RootNavigator` подписан на `authStore` (`session`, `user.role`, `user.activeOrgSubRole`, `studentProfile.onboardingCompleted`) и **декларативно монтирует только один активный граф**. Переход на экраны другой роли невозможен физически.

```mermaid
flowchart TD
    Root["RootNavigator"] -->|No session| Auth["AuthStack (04 Public Website Mobile)"]
    Root -->|role=STUDENT & !onboardingCompleted| Onb["OnboardingStack (S01-S08)"]
    Root -->|role=STUDENT & onboardingCompleted| Student["StudentRootStack (5 Tabs + Modals)"]
    Root -->|role=PARENT| Parent["ParentRootStack (4 Tabs + Modals)"]
    Root -->|role=ORGANIZATION & pending| OrgPending["OrgPendingStack (O01-O02)"]
    Root -->|role=ORGANIZATION & approved| Org["OrganizationRootStack (Dynamic 4 Tabs by OrgSubRole)"]
    Root -->|role=PLATFORM_ADMIN & mfaVerified| Admin["AdminRootStack (5 Tabs + Modals)"]
```

### Route Guards
1. **Auth Guard:** при `401 Unauthorized` и неуспешном refresh — очистка `SecureStore`, сброс TanStack Query кэша, возврат в `AuthStack`.
2. **Operator 2FA & TTL Guard:** для `PLATFORM_ADMIN` таймер неактивности 30 минут; по истечении — принудительный logout на `OperatorLogin`.
3. **Enrollment Gate:** внутри `Student` при попытке открыть `VacancyCatalog` при `enrollmentStatus !== 'CONFIRMED'` рендерится `VacancyLocked` (`53-19648`) с CTA перехода на `EnrollmentFlow`.
4. **Org Sub-Role Guard:** проверяет `canAccessRoute(user, routeName)` из `@career-nav/domain`; при попытке открыть deep link чужой подроли рендерится `StatePanel (NoAccess)`.

---

## 2. Auth & Guest Stack (без нижней навигации)

- `Welcome` (`53:692` Главная)
- `Login` (`53:3466` Вход)
- `Register` (`53:3375` Регистрация: Студент / Родитель с кодом / Организация)
- `AccountCreated` (`53:3977`)
- `VerifyEmail` (`53:4045`)
- `ResetPassword` (`53:3541`) -> `ResetPasswordSent` (`53:4115`)
- `GuestStart` (`53:7061` Гостевой старт)
- `LinkError` (`53:7131` Ошибка ссылки)
- `HelpAndDocs` (`53:7196` Помощь и юридические документы)
- `OperatorLogin` (`53:7437` Вход оператора платформы с 2FA — доступен по выделенной точке входа/deep link)

---

## 3. Student Navigation Tree (5 Bottom Tabs)

**Header Actions (на корневых экранах вкладок):** `Bell` -> `NotificationCenter`, `User` -> `ProfileOverview`.

| Tab # | Название | Иконка (`Navigator / Icon`) | Вложенный Stack (`NativeStack`) |
| :---: | --- | --- | --- |
| 1 | **Маршрут** | `Route` | `TrajectoryHome` (`46:68`), `Roadmap` (`S42`), `RoadmapNodeDetail` (`S43`), `Reward` (`S44`), `DiagnosticIntro` (`S09`), `DiagnosticInstructions` (`S10`), `DiagnosticRunner` (`S11–S20`), `DiagnosticResultsOverview` (`S21`), `DiagnosticResultsSkills` (`S22`), `DiagnosticMethodology` (`S26`) |
| 2 | **Пробы** | `Book` | `TrialsCatalog` (`S23`), `TrialDetail` (`S24`), `LessonOutline` (`S25`), `LessonViewer` (`S27–S29`: Theory/Video/Checklist), `AutoTest` (`S30–S31`), `AiAssignment` (`S32–S34`: Task/Pending/Result), `AiAppeal` (`S35`), `ManualAssignment` (`S36–S38`, `S40`: Submit/Pending/Feedback/Resubmit), `ManualChat` (`S39`), `Certificate` (`S41`) |
| 3 | **Каталог** | `Grid` | `SpecialtyCatalog` (`SE\|specialtyCatalog`), `SpecialtyDetail` (`SE\|specialtyDetail`), `SpecialtyCompare` (`SE\|specialtyCompare`), `CourseCompare` (`SE\|courseCompare`), `AdmissionCalculator` (`SE\|calculator*`: High/Borderline/Below), `EnrollmentFlow` (`SE\|enrollment*`: Request/Pending/Confirmed) |
| 4 | **Нави** | `Chat` | `AiChat` (`SE\|aiChat` / `Generating` / `Answer`), `AiHistory` (`SE\|aiHistory`) |
| 5 | **Ещё** | `More` | **Перехватывает нажатие** и открывает overlay/bottom sheet `MoreMenuSheet` (`49:986`), из которого открываются экраны в `StudentRootStack`: **Карьера** (`CareerMarket`, `VacancyCatalog` / `VacancyLocked`, `SavedVacancies`), **Профиль** (`ProfileOverview`, `ProfilePersonal`, `ProfileInterests`, `ProfileCertificates`, `ParentLinkCode`, `SecuritySettings`, `LegalConsents`), **Уведомления** (`NotificationCenter`, `NotificationChannels`), **Помощь** (`HelpAndDocs`) |

---

## 4. Parent Navigation Tree (4 Bottom Tabs)

| Tab # | Название | Вложенный Stack |
| :---: | --- | --- |
| 1 | **Обзор** | `ParentDashboard` (`P01_Dashboard`), `ChildReport` (`P02_ChildReport`), `AddChild` (`P08_AddChild`) |
| 2 | **Пробы** | `ParentTrials` (`P03_Trials`) + `FilterBottomSheet` (`53:37114`) |
| 3 | **Согласия** | `ParentConsents` (`P04_Consents`), `SignConsent` (`P05_SignConsent`), `WithdrawConsent` (`P06_WithdrawConsent`) |
| 4 | **Уведомления** | `ParentNotifications` (`P07_Notifications`) |

---

## 5. Organization Navigation Tree (4 Role-Scoped Bottom Tabs)

Навигатор `OrganizationNavigator` динамически собирает набор вкладок строго под `activeOrgSubRole`:

- **`ORG_ADMIN`:**
  1. `Обзор` -> `OrgDashboard` (`O03`)
  2. `Команда` -> `StaffList` (`O04` + `FilterBottomSheet`), `StaffRoleEditor` (`O05`)
  3. `Ссылки` -> `InviteLink` (`O06`)
  4. `Профиль` -> `OrgSettings` (`O07`), переключение подроли (если у пользователя >1 подроли)
- **`METHODIST`:**
  1. `Курсы` -> `CourseList` (`O08` + `FilterBottomSheet`), `CourseBuilder` (`O09`), `LessonEditor` (`O10`), `AssignmentEditor` (`O11`), `AiRubricEditor` (`O12`), `AutoTestEditor` (`O13`)
  2. `Специальности` -> `SpecialtiesBinding` (`O15` + `FilterBottomSheet`)
  3. `Публикация` -> `CoursePublish` (`O14`)
  4. `Профиль` -> `OrgMemberProfile` (переключение подроли / настройки)
- **`TEACHER_REVIEWER`:**
  1. `Очередь` -> `ReviewQueue` (`O16` + `FilterBottomSheet`), `ReviewWork` (`O17`), `AcceptedFeedback` (`O18`), `ReturnForRevision` (`O19`)
  2. `Сообщения` -> `ReviewerMessages` (`O20`)
  3. `Профиль` -> `OrgMemberProfile`
  *(Примечание: у `TEACHER_REVIEWER` и `CURATOR` по макетам 3 вкладки + единый tab bar layout без пустых заглушек; при расширении — вкладка Уведомления.)*
- **`CURATOR`:**
  1. `Группы` -> `GroupsDashboard` (`O21`), `GroupDetail` (`O22` + `FilterBottomSheet`), `StudentDetail` (`O23`)
  2. `Инвайты` -> `GroupInviteCodes` (`O24`)
  3. `Профиль` -> `OrgMemberProfile`
- **`ADMISSIONS_CAREER`:**
  1. `Обзор` -> `AdmissionsDashboard` (`O25`)
  2. `Реестр` -> `EnrollmentRegistry` (`O26` + `FilterBottomSheet`), `EnrollmentReview` (`O27`), `EnrollmentConfirmed` (`O28`)
  3. `Баллы` -> `CutoffScores` (`O29` + `FilterBottomSheet`), `EditCutoffScores` (`O30`)
  4. `Профиль` -> `OrgMemberProfile`

---

## 6. Platform Admin Navigation Tree (5 Bottom Tabs)

| Tab # | Название | Вложенный Stack |
| :---: | --- | --- |
| 1 | **Обзор** | `PlatformDashboard` (`53-7551`), `SystemAnalytics` (`53-9899`) |
| 2 | **Организ.** | `OrganizationList` (`53-7761`), `OrganizationDetail` (`53-7953`), `ApproveOrganization` (`53-8110`) |
| 3 | **Контент** | `DiagnosticBank` (`53-8222`), `QuestionEditor` (`53-8427`), `ImportExport` (`53-8684`), `LegalDocuments` (`53-8860`), `LegalVersionEditor` (`53-9014`), `ConsentRegistry` (`53-9151`) |
| 4 | **AI** | `AiMonitor` (`53-9341`), `AiRequestDetail` (`53-9545`) |
| 5 | **Аудит** | `AuditLog` (`53-9702`) |

---

## 7. Modals, Bottom Sheets и Overlays (`12 — States & Overlays`)

- **Global Modals (`presentation: 'transparentModal'` / portal):**
  - `ModalConfirmation` (`53-13188`) — подтверждение выхода из диагностики (`S18`), отзыва согласия, отклонения заявки организации, публикации курса.
  - `ToastHost` (`53-13279`) — верхние/нижние уведомления об успехе или ошибке.
- **Reusable Bottom Sheets:**
  - `MoreMenuSheet` (`49:986`) — меню «Ещё возможности» студента.
  - `FilterBottomSheet` (`393×760`) — единый параметризованный компонент фильтров для 8 реестров (`P03`, `O04`, `O08`, `O15`, `O16`, `O22`, `O26`, `O29`).
  - `DatePickerSheet` (`53-13303`) и `DropdownSheet` (`53-13280`).
  - `RoleSwitcherSheet` — быстрое переключение `activeOrgSubRole` для сотрудников с несколькими подролями.

---

## 8. Deep Linking (`careernav://`)

Схема приложения: `careernav://` (а также Universal Links / App Links `https://navigator.guap.ru/*` в Phase 4). Все параметры валидируются Zod-схемой в `linking.ts` до перехода.

| Deep Link Pattern | Целевой экран | Требуемая роль |
| --- | --- | --- |
| `careernav://auth/verify?token=...` | `VerifyEmail` (или `LinkError` при невалидном токене) | `GUEST` |
| `careernav://auth/invite?code=...` | `Register` (предзаполненный код организации/группы) | `GUEST` |
| `careernav://operator/login` | `OperatorLogin` | `GUEST` |
| `careernav://student/roadmap/:nodeId` | `RoadmapNodeDetail` | `STUDENT` |
| `careernav://student/trials/:trialId` | `TrialDetail` | `STUDENT` |
| `careernav://student/submissions/:submissionId` | `ManualFeedback` / `AiResult` | `STUDENT` |
| `careernav://student/specialties/:specialtyId` | `SpecialtyDetail` | `STUDENT` |
| `careernav://student/navi/:threadId` | `AiChat` | `STUDENT` |
| `careernav://parent/consents/:consentId` | `SignConsent` | `PARENT` |
| `careernav://org/reviews/:submissionId` | `ReviewWork` | `ORGANIZATION (TEACHER_REVIEWER)` |
| `careernav://org/enrollments/:requestId` | `EnrollmentReview` | `ORGANIZATION (ADMISSIONS_CAREER)` |
| `careernav://admin/organizations/:orgId` | `OrganizationDetail` | `PLATFORM_ADMIN` |
