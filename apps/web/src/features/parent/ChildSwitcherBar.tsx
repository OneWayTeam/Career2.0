import { UserPlus } from 'lucide-react';
import { formatEducationStage, type ParentChildSummary } from '@/services/parentRepository';
import { Avatar, Button } from '@/ui';

export interface ChildSwitcherBarProps {
  childrenList: readonly ParentChildSummary[];
  selectedStudentId: string | null;
  onSelectChild: (studentId: string) => void;
  onOpenLinkModal: () => void;
}

export function ChildSwitcherBar({
  childrenList,
  selectedStudentId,
  onSelectChild,
  onOpenLinkModal,
}: ChildSwitcherBarProps) {
  return (
    <section aria-label="Выбор ребёнка" className="parent-switcher-bar">
      <div className="parent-switcher-tabs">
        {childrenList.map((child) => {
          const isSelected = child.studentId === selectedStudentId;
          const stageLabel = formatEducationStage(
            child.student.educationStage,
            child.student.gradeOrCourse,
          );

          return (
            <button
              key={child.studentId}
              type="button"
              className="parent-child-tab"
              aria-pressed={isSelected}
              data-active={isSelected ? 'true' : undefined}
              onClick={() => onSelectChild(child.studentId)}
            >
              <Avatar name={child.student.fullName} size="sm" />
              <span className="parent-child-tab-copy">
                <strong>{child.student.fullName}</strong>
                <span className="parent-child-tab-meta">
                  {stageLabel}
                  {child.student.gpa !== null && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span className="parent-child-gpa-num">{child.student.gpa.toFixed(2)}</span>
                    </>
                  )}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <Button variant="quiet" className="parent-switcher-add" onClick={onOpenLinkModal}>
        <UserPlus size={16} strokeWidth={1.65} aria-hidden="true" />
        <span>Привязать ребёнка</span>
      </Button>
    </section>
  );
}
