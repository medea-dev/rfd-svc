# RFD Processor

queue consumer for `medea-rfd-jobs`. renders uploaded rfd documents and
writes the results back to R2 + D1. no http surface.

in dev it runs inside the api's vite dev server as an auxiliary worker, so
`mise run //apps/api:dev` brings up both with a shared queue, D1 and R2.
