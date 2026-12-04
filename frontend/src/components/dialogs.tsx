import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Icon, type IconName } from './icons';
import { Button, Modal } from './ui';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  icon?: IconName;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

const renderMessage = (message: ReactNode): ReactNode => {
  if (typeof message !== 'string') return message;
  const paragraphs = message.split(/\n{2,}/).filter(Boolean);
  if (paragraphs.length <= 1) return <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{message}</p>;
  return (
    <div className="space-y-2.5">
      {paragraphs.map((paragraph, index) => (
        <p key={index} className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {paragraph}
        </p>
      ))}
    </div>
  );
};

/**
 * In-app replacement for `window.confirm`: renders an accessible, focus-trapped
 * modal dialog portaled to `document.body` so it stacks cleanly even over other modals.
 */
export const ConfirmDialog = ({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  tone = 'danger',
  icon,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) => {
  const { t } = useTranslation('common');
  if (!open) return null;
  const resolvedIcon = icon ?? (tone === 'danger' ? 'alert' : 'info');

  return createPortal(
    <Modal
      open={open}
      title={title}
      onClose={loading ? () => undefined : onCancel}
      footer={
        <>
          <Button type="button" variant="secondary" disabled={loading} onClick={onCancel}>
            {cancelLabel ?? t('actions.cancel')}
          </Button>
          <Button
            type="button"
            variant={tone === 'danger' ? 'danger' : 'primary'}
            loading={loading}
            onClick={onConfirm}
          >
            {confirmLabel ?? t('actions.confirm')}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3.5">
        <span
          className={`mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl ring-1 ring-inset ${
            tone === 'danger'
              ? 'bg-rose-50 text-rose-600 ring-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/25'
              : 'bg-brand-50 text-brand-600 ring-brand-200/80 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-400/25'
          }`}
        >
          <Icon name={resolvedIcon} className="size-5" />
        </span>
        <div className="min-w-0 flex-1 pt-0.5">{renderMessage(message)}</div>
      </div>
    </Modal>,
    document.body,
  );
};

export interface ConfirmRequest {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  icon?: IconName;
  onConfirm?: () => void;
}

/**
 * Self-contained confirmation modal state. Render `{confirm.dialog}` once in
 * the component and call `confirm.ask({ ... })` instead of `window.confirm`.
 */
export const useConfirmDialog = () => {
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const resolverRef = useRef<((accepted: boolean) => void) | null>(null);

  useEffect(() => () => {
    resolverRef.current?.(false);
    resolverRef.current = null;
  }, []);

  const ask = useCallback((next: ConfirmRequest): Promise<boolean> => {
    resolverRef.current?.(false);
    setRequest(next);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const settle = useCallback((accepted: boolean) => {
    const current = request;
    setRequest(null);
    const resolve = resolverRef.current;
    resolverRef.current = null;
    if (accepted) current?.onConfirm?.();
    resolve?.(accepted);
  }, [request]);

  const dialog = request ? (
    <ConfirmDialog
      open
      title={request.title}
      message={request.message}
      confirmLabel={request.confirmLabel}
      cancelLabel={request.cancelLabel}
      tone={request.tone}
      icon={request.icon}
      onConfirm={() => settle(true)}
      onCancel={() => settle(false)}
    />
  ) : null;

  return { ask, dialog };
};

export interface PromptDialogProps {
  open: boolean;
  title: string;
  message?: ReactNode;
  placeholder?: string;
  defaultValue?: string;
  submitLabel?: string;
  cancelLabel?: string;
  onSubmit: (value: string) => void;
  onCancel: () => void;
}

/**
 * In-app replacement for `window.prompt`: renders a focused text input inside
 * a portaled modal dialog with keyboard submit and Escape cancellation.
 */
export const PromptDialog = ({
  open,
  title,
  message,
  placeholder,
  defaultValue = '',
  submitLabel,
  cancelLabel,
  onSubmit,
  onCancel,
}: PromptDialogProps) => {
  const { t } = useTranslation('common');
  const [value, setValue] = useState(defaultValue);

  useEffect(() => {
    if (open) setValue(defaultValue);
  }, [open, defaultValue]);

  if (!open) return null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
  };

  return createPortal(
    <Modal open={open} title={title} onClose={onCancel}>
      <form onSubmit={submit} className="space-y-4">
        {message && renderMessage(message)}
        <input
          autoFocus
          className="input"
          value={value}
          placeholder={placeholder}
          aria-label={title}
          onChange={(event) => setValue(event.target.value)}
          required
        />
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onCancel}>
            {cancelLabel ?? t('actions.cancel')}
          </Button>
          <Button type="submit" disabled={!value.trim()}>
            {submitLabel ?? t('actions.save')}
          </Button>
        </div>
      </form>
    </Modal>,
    document.body,
  );
};

export interface PromptRequest {
  title: string;
  message?: ReactNode;
  placeholder?: string;
  defaultValue?: string;
  submitLabel?: string;
  cancelLabel?: string;
}

/**
 * Self-contained text prompt modal state. Render `{prompt.dialog}` once in
 * the component and `await prompt.ask({ ... })` instead of `window.prompt`.
 */
export const usePromptDialog = () => {
  const [request, setRequest] = useState<PromptRequest | null>(null);
  const resolverRef = useRef<((value: string | null) => void) | null>(null);

  useEffect(() => () => {
    resolverRef.current?.(null);
    resolverRef.current = null;
  }, []);

  const ask = useCallback((next: PromptRequest): Promise<string | null> => {
    resolverRef.current?.(null);
    setRequest(next);
    return new Promise<string | null>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const settle = useCallback((value: string | null) => {
    setRequest(null);
    const resolve = resolverRef.current;
    resolverRef.current = null;
    resolve?.(value);
  }, []);

  const dialog = request ? (
    <PromptDialog
      open
      title={request.title}
      message={request.message}
      placeholder={request.placeholder}
      defaultValue={request.defaultValue}
      submitLabel={request.submitLabel}
      cancelLabel={request.cancelLabel}
      onSubmit={(value) => settle(value)}
      onCancel={() => settle(null)}
    />
  ) : null;

  return { ask, dialog };
};
