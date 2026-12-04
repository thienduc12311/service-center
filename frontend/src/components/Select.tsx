import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from './icons';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  disabled?: boolean;
  group?: string;
  badge?: string;
  dotColor?: string;
}

export interface SelectProps<T extends string = string> {
  value?: T;
  defaultValue?: T;
  onChange?: (value: T) => void;
  options: readonly SelectOption<T>[];
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  name?: string;
  required?: boolean;
  size?: 'sm' | 'md';
  icon?: IconName;
  className?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
}

interface PopoverRect {
  top?: number;
  bottom?: number;
  left: number;
  minWidth: number;
  maxHeight: number;
}

const POPOVER_GAP = 6;
const VIEWPORT_MARGIN = 12;
const MAX_LIST_HEIGHT = 280;

const computePopoverRect = (trigger: HTMLElement): PopoverRect => {
  const rect = trigger.getBoundingClientRect();
  const spaceBelow = window.innerHeight - rect.bottom - VIEWPORT_MARGIN;
  const spaceAbove = rect.top - VIEWPORT_MARGIN;
  const openUpward = spaceBelow < 180 && spaceAbove > spaceBelow;
  const available = Math.max(120, Math.min(MAX_LIST_HEIGHT, (openUpward ? spaceAbove : spaceBelow) - POPOVER_GAP));
  const minWidth = Math.max(rect.width, 148);
  const maxLeft = Math.max(VIEWPORT_MARGIN, window.innerWidth - minWidth - VIEWPORT_MARGIN);
  const left = Math.max(VIEWPORT_MARGIN, Math.min(rect.left, maxLeft));

  if (openUpward) {
    return { bottom: window.innerHeight - rect.top + POPOVER_GAP, left, minWidth, maxHeight: available };
  }
  return { top: rect.bottom + POPOVER_GAP, left, minWidth, maxHeight: available };
};

/**
 * Custom design-system dropdown that replaces native OS `<select>` menus.
 * Keeps focus on its button (`aria-activedescendant`) and portals its listbox
 * to `document.body`, so it never clips inside cards or tables and stacks
 * cleanly inside `<Modal>` focus traps.
 */
export function Select<T extends string = string>({
  value: controlledValue,
  defaultValue,
  onChange,
  options,
  placeholder,
  disabled = false,
  id,
  name,
  size = 'md',
  icon,
  className = '',
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
}: SelectProps<T>) {
  const generatedId = useId();
  const triggerId = id ?? `${generatedId}-trigger`;
  const listId = `${generatedId}-listbox`;
  const isControlled = controlledValue !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState<string>(() => defaultValue ?? options[0]?.value ?? '');
  const currentValue = (isControlled ? controlledValue : uncontrolledValue) ?? '';

  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState<number>(-1);
  const [popoverRect, setPopoverRect] = useState<PopoverRect | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const typeaheadRef = useRef<{ text: string; at: number }>({ text: '', at: 0 });

  const selectedIndex = useMemo(
    () => options.findIndex((option) => option.value === currentValue),
    [options, currentValue],
  );
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  const firstEnabledIndex = useCallback(
    (start = 0, step: 1 | -1 = 1): number => {
      if (!options.length) return -1;
      for (let count = 0; count < options.length; count += 1) {
        const index = (start + count * step + options.length) % options.length;
        if (!options[index]?.disabled) return index;
      }
      return -1;
    },
    [options],
  );

  const openMenu = useCallback(
    (preferredIndex?: number) => {
      if (disabled || options.length === 0) return;
      const start =
        preferredIndex !== undefined
          ? preferredIndex
          : selectedIndex >= 0 && !options[selectedIndex]?.disabled
            ? selectedIndex
            : firstEnabledIndex(0, 1);
      setHighlighted(start);
      if (triggerRef.current) setPopoverRect(computePopoverRect(triggerRef.current));
      setOpen(true);
    },
    [disabled, firstEnabledIndex, options, selectedIndex],
  );

  const closeMenu = useCallback((refocus = false) => {
    setOpen(false);
    setHighlighted(-1);
    if (refocus) triggerRef.current?.focus();
  }, []);

  const choose = useCallback(
    (option: SelectOption<T>) => {
      if (option.disabled) return;
      if (!isControlled) setUncontrolledValue(option.value);
      onChange?.(option.value);
      closeMenu(true);
    },
    [closeMenu, isControlled, onChange],
  );

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const update = () => {
      if (triggerRef.current) setPopoverRect(computePopoverRect(triggerRef.current));
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open]);

  useEffect(() => {
    if (isControlled) return;
    const form = triggerRef.current?.form;
    if (!form) return;
    const onReset = () => setUncontrolledValue(defaultValue ?? options[0]?.value ?? '');
    form.addEventListener('reset', onReset);
    return () => form.removeEventListener('reset', onReset);
  }, [defaultValue, isControlled, options]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target) || listRef.current?.contains(target)) return;
      setOpen(false);
      setHighlighted(-1);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open || highlighted < 0) return;
    const optionEl = listRef.current?.querySelector<HTMLElement>(`[data-option-index="${highlighted}"]`);
    optionEl?.scrollIntoView?.({ block: 'nearest' });
  }, [open, highlighted]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;

    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openMenu();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        openMenu(firstEnabledIndex(options.length - 1, -1));
      }
      return;
    }

    switch (event.key) {
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        closeMenu(true);
        return;
      case 'Tab':
        closeMenu(false);
        return;
      case 'ArrowDown':
        event.preventDefault();
        setHighlighted((current) => firstEnabledIndex((current < 0 ? 0 : current + 1) % options.length, 1));
        return;
      case 'ArrowUp':
        event.preventDefault();
        setHighlighted((current) => firstEnabledIndex((current < 0 ? options.length - 1 : current - 1 + options.length) % options.length, -1));
        return;
      case 'Home':
        event.preventDefault();
        setHighlighted(firstEnabledIndex(0, 1));
        return;
      case 'End':
        event.preventDefault();
        setHighlighted(firstEnabledIndex(options.length - 1, -1));
        return;
      case 'Enter':
      case ' ': {
        event.preventDefault();
        const active = options[highlighted];
        if (active && !active.disabled) choose(active);
        return;
      }
      default: {
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          const now = Date.now();
          const query = now - typeaheadRef.current.at < 500
            ? `${typeaheadRef.current.text}${event.key.toLowerCase()}`
            : event.key.toLowerCase();
          typeaheadRef.current = { text: query, at: now };
          const match = options.findIndex((option) => !option.disabled && option.label.toLowerCase().startsWith(query));
          if (match >= 0) setHighlighted(match);
        }
      }
    }
  };

  const optionId = (index: number) => `${generatedId}-opt-${index}`;
  const displayLabel = selectedOption?.label ?? placeholder ?? '';
  const isPlaceholder = !selectedOption || (Boolean(placeholder) && selectedOption.value === '');

  const sections = useMemo(() => {
    const grouped: Array<{ group: string | null; items: Array<{ option: SelectOption<T>; index: number }> }> = [];
    options.forEach((option, index) => {
      const group = option.group ?? null;
      const last = grouped.at(-1);
      if (last && last.group === group) last.items.push({ option, index });
      else grouped.push({ group, items: [{ option, index }] });
    });
    return grouped;
  }, [options]);

  const popoverStyle: CSSProperties | undefined = popoverRect
    ? {
        position: 'fixed',
        top: popoverRect.top,
        bottom: popoverRect.bottom,
        left: popoverRect.left,
        minWidth: popoverRect.minWidth,
        maxWidth: `min(24rem, calc(100vw - ${VIEWPORT_MARGIN * 2}px))`,
      }
    : undefined;

  return (
    <>
      {name && <input type="hidden" name={name} value={currentValue} />}
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && highlighted >= 0 ? optionId(highlighted) : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        disabled={disabled}
        onClick={() => (open ? closeMenu(false) : openMenu())}
        onKeyDown={handleKeyDown}
        className={`input inline-flex cursor-pointer items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:opacity-50 ${
          size === 'sm' ? 'h-8 py-1 text-[13px]' : 'h-9 py-1.5 text-sm'
        } ${open ? 'border-brand-500 ring-4 ring-brand-500/12 dark:border-brand-400 dark:ring-brand-400/15' : ''} ${className}`}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {icon && <Icon name={icon} className="size-4 shrink-0 text-slate-400" />}
          {selectedOption?.dotColor && (
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: selectedOption.dotColor }}
            />
          )}
          <span className={`truncate ${isPlaceholder ? 'text-slate-400 dark:text-slate-500' : 'text-slate-900 dark:text-slate-100'}`}>
            {displayLabel}
          </span>
        </span>
        <Icon
          name="chevronDown"
          className={`size-4 shrink-0 text-slate-400 transition-transform duration-150 ${open ? 'rotate-180 text-brand-500' : ''}`}
        />
      </button>

      {open && popoverStyle && createPortal(
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          style={popoverStyle}
          className="popover-surface animate-pop-in z-[70] overflow-hidden p-1.5"
        >
          <div className="scrollbar-thin overflow-y-auto overscroll-contain" style={{ maxHeight: popoverRect?.maxHeight }}>
            {sections.map((section, sectionIndex) => (
              <div key={`${section.group ?? 'default'}-${sectionIndex}`} role={section.group ? 'group' : 'presentation'}>
                {section.group && (
                  <p className="px-2.5 pt-2 pb-1 text-[10.5px] font-bold uppercase tracking-[0.09em] text-slate-400 dark:text-slate-500">
                    {section.group}
                  </p>
                )}
                {section.items.map(({ option, index }) => {
                  const isSelected = option.value === currentValue;
                  const isActive = index === highlighted;
                  return (
                    <div
                      key={`${option.value}-${index}`}
                      id={optionId(index)}
                      data-option-index={index}
                      role="option"
                      aria-selected={isSelected}
                      aria-disabled={option.disabled || undefined}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseEnter={() => {
                        if (!option.disabled) setHighlighted(index);
                      }}
                      onClick={() => choose(option)}
                      className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm transition-colors ${
                        option.disabled
                          ? 'cursor-not-allowed opacity-40'
                          : isActive
                            ? 'cursor-pointer bg-brand-50 text-brand-800 dark:bg-brand-500/18 dark:text-brand-100'
                            : isSelected
                              ? 'cursor-pointer bg-slate-50/90 text-slate-900 dark:bg-white/[0.04] dark:text-white'
                              : 'cursor-pointer text-slate-700 hover:bg-slate-100/80 dark:text-slate-200 dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      {option.dotColor && (
                        <span
                          aria-hidden="true"
                          className="size-2 shrink-0 rounded-full"
                          style={{ backgroundColor: option.dotColor }}
                        />
                      )}
                      <span className={`min-w-0 flex-1 truncate ${isSelected ? 'font-semibold' : 'font-medium'}`}>
                        {option.label}
                      </span>
                      {option.badge && (
                        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-white/[0.08] dark:text-slate-300">
                          {option.badge}
                        </span>
                      )}
                      {isSelected && (
                        <Icon name="check" className="size-4 shrink-0 text-brand-600 dark:text-brand-300" />
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
