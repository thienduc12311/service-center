import { useEffect, useMemo, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import type { GlobalSearchKind } from '@service-center/shared';
import { useGlobalSearch } from '../hooks/queries';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { ErrorNotice, IconButton, Modal, Spinner } from './ui';
import { Icon, type IconName } from './icons';

const GROUP_ICONS: Record<GlobalSearchKind, IconName> = {
  person: 'person',
  team: 'team',
  position: 'people',
  plan: 'plans',
  song: 'music',
  media: 'media',
};

/**
 * Command-palette search across people, teams, positions, plans, songs and
 * files. Supports Cmd/Ctrl+K and arrow-key navigation; results come only from
 * records the signed-in person could open anyway.
 */
export const GlobalSearch = () => {
  const { t } = useTranslation(['home', 'common']);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const debounced = useDebouncedValue(query);
  const results = useGlobalSearch(open ? debounced : '');

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const close = () => {
    setOpen(false);
    setQuery('');
    setActiveIndex(0);
  };

  const searching = debounced.trim().length >= 2;
  const flatHits = useMemo(
    () => (results.data?.groups ?? []).flatMap((group) => group.hits.map((hit) => ({ ...hit, groupKind: group.kind }))),
    [results.data],
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [debounced, results.data]);

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (!flatHits.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % flatHits.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => (index - 1 + flatHits.length) % flatHits.length);
    } else if (event.key === 'Enter') {
      const target = flatHits[activeIndex];
      if (target) {
        event.preventDefault();
        close();
        navigate(target.href);
      }
    }
  };

  let runningIndex = 0;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group flex h-9 cursor-pointer items-center gap-2 rounded-xl text-slate-500 transition-all duration-150 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-500
          max-md:w-9 max-md:justify-center max-md:hover:bg-slate-100 md:w-64 md:bg-app-surface md:px-3 md:shadow-[0_1px_2px_rgb(15_23_42/0.04)] md:ring-1 md:ring-inset md:ring-slate-200/90
          md:hover:ring-brand-300 dark:text-slate-400 dark:hover:text-white max-md:dark:hover:bg-white/[0.07] md:dark:bg-slate-900/90 md:dark:ring-white/[0.1] md:dark:hover:ring-brand-400/40"
        aria-label={t('common:actions.search')}
        title={t('search.button')}
      >
        <Icon name="search" className="size-[18px] transition-colors group-hover:text-brand-600 md:size-4 dark:group-hover:text-brand-300" />
        <span className="hidden flex-1 truncate text-left text-[13px] md:block">{t('search.placeholder')}</span>
        <kbd className="hidden rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-slate-500 ring-1 ring-inset ring-slate-200/80 md:block dark:bg-white/[0.06] dark:text-slate-400 dark:ring-white/[0.08]">
          ⌘K
        </kbd>
      </button>
      {/* Portaled: the sticky header's backdrop blur would otherwise become the
          containing block for the fixed dialog and clip it. */}
      {createPortal(
        <Modal open={open} title={t('common:actions.search')} onClose={close}>
          <div className="space-y-4">
            <div className="relative">
              <Icon name="search" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
              <input
                autoFocus
                aria-label={t('search.inputLabel')}
                className="input h-11 pr-10 pl-10 text-[15px]"
                placeholder={t('search.placeholder')}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
              />
              {query && (
                <IconButton
                  icon="close"
                  size="sm"
                  label={t('common:actions.clear')}
                  onClick={() => setQuery('')}
                  className="absolute top-1/2 right-1.5 -translate-y-1/2"
                />
              )}
            </div>
            <ErrorNotice error={results.error} />
            {!searching ? (
              <div className="surface-inset flex items-center gap-3 px-4 py-3.5 text-sm text-slate-500 dark:text-slate-400">
                <Icon name="sparkle" className="size-4 shrink-0 text-brand-500" />
                <span>{t('search.minLength')}</span>
              </div>
            ) : results.isFetching && !results.data ? (
              <div className="flex justify-center py-8">
                <Spinner className="size-5 text-brand-500" />
              </div>
            ) : (results.data?.groups.length ?? 0) === 0 ? (
              <div className="surface-inset py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                {t('search.nothingFound')}
              </div>
            ) : (
              <div className="scrollbar-thin max-h-96 space-y-4 overflow-y-auto pr-1">
                {results.data?.groups.map((group) => {
                  const icon = GROUP_ICONS[group.kind satisfies GlobalSearchKind];
                  return (
                    <section key={group.kind}>
                      <h3 className="mb-1.5 flex items-center gap-1.5 px-2 text-[11px] font-bold uppercase tracking-[0.09em] text-slate-400 dark:text-slate-500">
                        <Icon name={icon} className="size-3.5" />
                        {t(`search.groups.${group.kind satisfies GlobalSearchKind}`)}
                      </h3>
                      <ul className="space-y-0.5">
                        {group.hits.map((hit) => {
                          const itemIndex = runningIndex++;
                          const selected = itemIndex === activeIndex;
                          return (
                            <li key={`${hit.kind}-${hit.id}`}>
                              <button
                                type="button"
                                onMouseEnter={() => setActiveIndex(itemIndex)}
                                className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                                  selected
                                    ? 'bg-brand-50 text-brand-800 dark:bg-brand-500/18 dark:text-brand-100'
                                    : 'text-slate-800 hover:bg-slate-100/80 dark:text-slate-200 dark:hover:bg-white/[0.06]'
                                }`}
                                onClick={() => {
                                  close();
                                  navigate(hit.href);
                                }}
                              >
                                <span className="min-w-0 truncate font-medium">
                                  {hit.title}
                                  {hit.archived && (
                                    <span className="ml-2 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">
                                      {t('search.archived')}
                                    </span>
                                  )}
                                </span>
                                <span className="flex shrink-0 items-center gap-2">
                                  {hit.subtitle && (
                                    <span className="max-w-44 truncate text-xs text-slate-500 dark:text-slate-400">
                                      {hit.subtitle}
                                    </span>
                                  )}
                                  {selected && <Icon name="arrowRight" className="size-3.5 text-brand-600 dark:text-brand-300" />}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                      {group.has_more && (
                        <p className="mt-1 px-3 text-xs text-slate-500 dark:text-slate-400">{t('search.moreMatches')}</p>
                      )}
                    </section>
                  );
                })}
              </div>
            )}
          </div>
        </Modal>,
        document.body,
      )}
    </>
  );
};
