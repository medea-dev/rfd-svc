import { RevisionStatus } from '#/components/rfd-page/revisions';
import { RfdState } from '#/components/rfd-state';
import { Input } from '#/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '#/components/ui/table';
import {
  DEFAULT_DIR,
  normaliseFilters,
  type RfdAuthor,
  type RfdFilters,
  type RfdSort,
  type RfdWithoutContent,
} from '@medea/rfd-types';
import { IconArrowDown, IconArrowUp, IconArrowsSort } from '@tabler/icons-react';
import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  globalFilteringFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type FilterFn,
  type SortingState,
  type Updater,
} from '@tanstack/react-table';
import { Link, useNavigate, useRouterState } from '@tanstack/react-router';
import { cn } from 'cn';
import { createContext, useContext, useDeferredValue, useState } from 'react';

// Sorting is manual: the API sorts (?sort=&dir=) and TanStack only tracks which header is
// active. The search box is a client-side global filter over the rows the API returned.
const features = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
});

type Features = typeof features;

const pad = (number: number) => String(number).padStart(4, '0');

/** Case-insensitive substring match; "rfd 3" and "0003" both find RFD 3. */
const search: FilterFn<Features, RfdWithoutContent> = (row, columnId, value: string) => {
  const query = value
    .trim()
    .toLowerCase()
    .replace(/^rfd\s*/, '');
  return (
    !query ||
    String(row.getValue(columnId) ?? '')
      .toLowerCase()
      .includes(query)
  );
};

const SEARCHED_COLUMNS = new Set(['number', 'title', 'author', 'labels']);

// Cells link to filtered views, so they need the current filters. Context keeps the column
// definitions at module scope, as TanStack wants them stable.
const FiltersContext = createContext<RfdFilters>({});

const chip = 'rounded-full border border-border px-2 py-0.5 text-xs hover:bg-muted transition-colors';

const AuthorLinks = ({ authors }: { authors: RfdAuthor[] }) => {
  const filters = useContext(FiltersContext);
  return (
    <div className="flex flex-wrap gap-x-2">
      {authors.map(author =>
        // Filtering is by email, so authors without one aren't links.
        author.email ? (
          <Link
            key={author.email}
            to="/"
            search={normaliseFilters(filters, { author: author.email })}
            title={author.email}
            className="hover:text-foreground hover:underline underline-offset-4"
          >
            {author.name}
          </Link>
        ) : (
          <span key={author.name}>{author.name}</span>
        ),
      )}
    </div>
  );
};

const LabelLinks = ({ labels }: { labels: string[] }) => {
  const filters = useContext(FiltersContext);
  return (
    <div className="flex flex-wrap gap-1">
      {labels.map(label => (
        <Link
          key={label}
          to="/"
          search={normaliseFilters(filters, { label })}
          className={chip}
        >
          {label}
        </Link>
      ))}
    </div>
  );
};

const helper = createColumnHelper<Features, RfdWithoutContent>();

// Column ids that match an RfdSort are sortable by the API; the rest aren't.
const columns = helper.columns([
  helper.accessor(rfd => pad(rfd.rfdNumber), {
    id: 'number',
    header: 'RFD',
    sortDescFirst: true,
    cell: info => <span className="font-mono text-muted-foreground">{info.getValue()}</span>,
  }),
  helper.accessor(rfd => rfd.title ?? '', {
    id: 'title',
    header: 'Title',
    cell: ({ row }) => (
      <span className="inline-flex flex-wrap items-center gap-2">
        <Link
          to="/rfd/$num"
          params={{ num: String(row.original.rfdNumber) }}
          className="font-display font-bold hover:underline underline-offset-4"
        >
          {row.original.title ?? 'Untitled'}
        </Link>
        {/* never merged: the list shows its newest preview. */}
        {!row.original.published && <RevisionStatus published={false} />}
      </span>
    ),
  }),
  helper.accessor(rfd => (rfd.authors ?? []).map(author => author.name).join(', '), {
    id: 'author',
    header: 'Authors',
    cell: ({ row }) => <AuthorLinks authors={row.original.authors ?? []} />,
  }),
  helper.accessor(rfd => (rfd.labels ?? []).join(' '), {
    id: 'labels',
    header: 'Labels',
    enableSorting: false,
    cell: ({ row }) => <LabelLinks labels={row.original.labels ?? []} />,
  }),
  helper.accessor(rfd => rfd.state ?? '', {
    id: 'state',
    header: 'State',
    enableSorting: false,
    cell: ({ row }) => <RfdState state={row.original.state ?? null} />,
  }),
  helper.accessor(rfd => rfd.committedAt?.slice(0, 10) ?? '', {
    id: 'updated',
    header: 'Updated',
    sortDescFirst: true,
    cell: info => <span className="font-mono text-sm text-muted-foreground whitespace-nowrap">{info.getValue()}</span>,
  }),
]);

/** Less important columns drop out on narrow screens. */
const COLUMN_CLASSES: Record<string, string> = {
  number: 'w-16',
  author: 'hidden md:table-cell',
  labels: 'hidden lg:table-cell',
  updated: 'hidden sm:table-cell w-28',
};

const FilterChips = ({ filters }: { filters: RfdFilters }) =>
  filters.label || filters.author ? (
    <div className="flex flex-wrap items-center gap-2 max-w-screen-xl w-full px-2 text-sm">
      {filters.label && (
        <Link
          to="/"
          search={normaliseFilters(filters, { label: undefined })}
          className={chip}
          aria-label={`Remove label filter ${filters.label}`}
        >
          label: {filters.label} ×
        </Link>
      )}
      {filters.author && (
        <Link
          to="/"
          search={normaliseFilters(filters, { author: undefined })}
          className={chip}
          aria-label={`Remove author filter ${filters.author}`}
        >
          author: {filters.author} ×
        </Link>
      )}
    </div>
  ) : null;

const SortIcon = ({ sorted }: { sorted: false | 'asc' | 'desc' }) =>
  sorted === 'asc' ? (
    <IconArrowUp className="size-3.5" />
  ) : sorted === 'desc' ? (
    <IconArrowDown className="size-3.5" />
  ) : (
    <IconArrowsSort className="size-3.5 opacity-40" />
  );

export const RfdIndex = ({ rfds, filters }: { rfds: RfdWithoutContent[]; filters: RfdFilters }) => {
  const navigate = useNavigate({ from: '/' });
  // The route's loader refetches on a search change; dim the stale rows meanwhile.
  const navigating = useRouterState({ select: state => state.isLoading });
  const [query, setQuery] = useState('');
  const globalFilter = useDeferredValue(query);

  const sort = filters.sort ?? 'number';
  const sorting: SortingState = [{ id: sort, desc: (filters.dir ?? DEFAULT_DIR[sort]) === 'desc' }];

  const onSortingChange = (updater: Updater<SortingState>) => {
    const [next] = typeof updater === 'function' ? updater(sorting) : updater;
    if (!next) return;
    void navigate({
      search: normaliseFilters(filters, { sort: next.id as RfdSort, dir: next.desc ? 'desc' : 'asc' }),
      resetScroll: false,
    });
  };

  const table = useTable({
    features,
    columns,
    data: rfds,
    getRowId: rfd => String(rfd.rfdNumber),
    state: { sorting, globalFilter },
    onSortingChange,
    onGlobalFilterChange: setQuery,
    manualSorting: true,
    enableMultiSort: false,
    enableSortingRemoval: false,
    globalFilterFn: search,
    getColumnCanGlobalFilter: column => SEARCHED_COLUMNS.has(column.id),
  });

  const rows = table.getRowModel().rows;
  const filtered = Boolean(filters.label || filters.author || globalFilter.trim());

  return (
    <FiltersContext value={filters}>
      <Input
        value={query}
        onChange={e => setQuery(e.target.value)}
        placeholder="Filter by title, number, author or label"
        aria-label="Filter RFDs"
        className="h-12 px-4 max-w-screen-sm w-full"
      />
      <FilterChips filters={filters} />
      <div className={cn('max-w-screen-xl w-full transition-opacity', navigating && 'opacity-60')}>
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map(group => (
              <TableRow key={group.id}>
                {group.headers.map(header => {
                  const sorted = header.column.getIsSorted();
                  return (
                    <TableHead
                      key={header.id}
                      className={COLUMN_CLASSES[header.column.id]}
                      aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                    >
                      {header.isPlaceholder ? null : header.column.getCanSort() ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className={cn(
                            'inline-flex items-center gap-1 hover:text-foreground',
                            sorted && 'text-foreground',
                          )}
                        >
                          <table.FlexRender header={header} />
                          <SortIcon sorted={sorted} />
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.map(row => (
              <TableRow key={row.id}>
                {row.getAllCells().map(cell => (
                  <TableCell
                    key={cell.id}
                    className={cn('align-top', COLUMN_CLASSES[cell.column.id])}
                  >
                    <table.FlexRender cell={cell} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="py-8 text-center text-muted-foreground"
                >
                  {filtered ? 'No RFDs match that filter.' : 'No RFDs yet.'}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </FiltersContext>
  );
};

export const RfdIndexFallback = () => (
  <>
    <Input
      disabled
      placeholder="Filter by title, number, author or label"
      className="h-12 px-4 max-w-screen-sm w-full"
    />
    <div className="max-w-screen-xl w-full h-48 bg-muted animate-pulse rounded-lg" />
  </>
);
