import { type KeyboardEvent, type ReactNode, useId } from 'react';

type Tab = { value: string; label: string; content?: ReactNode; disabled?: boolean };

export function SegmentedTabs({
  label,
  tabs,
  value,
  onChange,
}: {
  label: string;
  tabs: readonly Tab[];
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const hasPanels = tabs.some((tab) => tab.content !== undefined);
  const active =
    tabs.find((tab) => tab.value === value && !tab.disabled) ?? tabs.find((tab) => !tab.disabled);
  const tabId = (tab: Tab) => `${id}-tab-${encodeURIComponent(tab.value)}`;
  const panelId = (tab: Tab) => `${id}-panel-${encodeURIComponent(tab.value)}`;

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, current: Tab) {
    const enabled = tabs.filter((tab) => !tab.disabled);
    const index = enabled.indexOf(current);
    let next: Tab | undefined;

    switch (event.key) {
      case 'ArrowRight':
        next = enabled[(index + 1) % enabled.length];
        break;
      case 'ArrowLeft':
        next = enabled[(index + enabled.length - 1) % enabled.length];
        break;
      case 'Home':
        next = enabled[0];
        break;
      case 'End':
        next = enabled.at(-1);
        break;
      default:
        return;
    }

    if (!next) return;
    event.preventDefault();
    document.getElementById(tabId(next))?.focus();
    onChange(next.value);
  }

  return (
    <>
      <div role="tablist" aria-label={label} className="ui-tabs">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            id={tabId(tab)}
            type="button"
            role="tab"
            aria-selected={tab === active}
            aria-controls={hasPanels ? panelId(tab) : undefined}
            disabled={tab.disabled}
            tabIndex={tab === active ? 0 : -1}
            onClick={() => onChange(tab.value)}
            onKeyDown={(event) => moveFocus(event, tab)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {hasPanels &&
        tabs.map((tab) => (
          <div
            key={tab.value}
            id={panelId(tab)}
            role="tabpanel"
            aria-labelledby={tabId(tab)}
            hidden={tab !== active}
            tabIndex={0}
            className="ui-tab-panel"
          >
            {tab.content}
          </div>
        ))}
    </>
  );
}
