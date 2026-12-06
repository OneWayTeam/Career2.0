import type { OrgSubRole } from '@career-nav/shared-types';
import { useState } from 'react';
import { roleNames, useAuthStore } from '@/store/authStore';
import { Button } from '@/ui';
import { subRoleNames } from './roles';

type DemoRole = Parameters<ReturnType<typeof useAuthStore.getState>['switchDemoRole']>[0];

const demoChoices: { role: DemoRole; subRole?: OrgSubRole; label: string }[] = [
  { role: 'STUDENT', label: roleNames.STUDENT },
  { role: 'PARENT', label: roleNames.PARENT },
  ...Object.entries(subRoleNames).map(([key, label]) => ({
    role: 'ORGANIZATION' as const,
    subRole: key as OrgSubRole,
    label,
  })),
  { role: 'PLATFORM_ADMIN', label: roleNames.PLATFORM_ADMIN },
];

export function DemoRolePicker() {
  const switchRole = useAuthStore((state) => state.switchDemoRole);
  const [selected, setSelected] = useState(0);

  return (
    <form
      className="auth-form"
      onSubmit={(event) => {
        event.preventDefault();
        const choice = demoChoices[selected];
        if (choice) switchRole(choice.role, choice.subRole);
      }}
    >
      <label className="auth-select">
        Демо-роль
        <select
          className="ui-theme-select"
          value={selected}
          onChange={(event) => setSelected(Number(event.currentTarget.value))}
        >
          {demoChoices.map(({ label }, index) => (
            <option key={label} value={index}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <Button type="submit">Открыть демо</Button>
    </form>
  );
}
