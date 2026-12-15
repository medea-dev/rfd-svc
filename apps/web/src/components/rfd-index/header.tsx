import { m } from '#/paraglide/messages';

export const RfdIndexHeader = () => (
  <>
    <h1 className="text-4xl font-display font-black text-center w-full">{m.page_index_hero_title()}</h1>
    <p className="text-muted-foreground text-center max-w-2xl">{m.page_index_hero_subtitle()}</p>
  </>
);
