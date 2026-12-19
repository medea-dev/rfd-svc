# RFD Services

The services we use to power our RFDs website at [rfd.medea.systems](https://rfd.medea.systems).

## The Workers

This repository contains three [Cloudflare Workers](http://cloudflare.com/workers)
that hold specific concerns;

- **[The API](./apps/api):** A RESTful API providing programmatic access to our
  RFDs over HTTP, as well as a GitHub Webhook that is used to ingest RFDs from
  [`medea-dev/rfd`](https://github.com/medea-dev/rfd) on push to `main`, or any
  pull request with the `rfd-preview` label added.

- **[The Processor](./apps/processor):** A background worker fed by a
  [Worker Queue](https://cloudflare.com/products/queues/) that handles the
  actual ingestion of RFDs from the API's webhook; transforming the Asciidoc
  sources, handling the write path to the database, and syncing media assets to
  [Cloudflare R2](https://cloudflare.com/r2).

- **[The Site](./apps/web):** A TanStack Start/React-based frontend that uses
  Oxide's Asciidoc renderer to SSR-generate RFD content for easy viewing online
  away from PR diffs on the main RFD repository, as well as adding the ability
  to search through and filter the RFDs we have stored.

All three of these workers are deployed with the `cf` CLI when Cloudflare
detects changes.

## License

This software is licensed under the [`Apache-2.0`](./LICENSE) license.
