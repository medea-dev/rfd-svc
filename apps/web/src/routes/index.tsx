import { Shell } from '#/components/shell';
import { m } from '#/paraglide/messages';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/')({
  component: Home,
  head: () => ({
    meta: [{ title: m.page_index_head_title() }],
  }),
});

function Home() {
  return (
    <Shell>
      <div className="p-8">
        <h1 className="text-4xl font-bold">Welcome to TanStack Start</h1>
        <p className="mt-4 text-lg">
          Edit <code>src/routes/index.tsx</code> to get started.
        </p>
      </div>
    </Shell>
  );
}
