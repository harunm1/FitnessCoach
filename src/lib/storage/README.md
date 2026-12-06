# src/lib/storage

Where uploaded files are kept. The app talks to a small `PhotoStorage` interface (`types.ts`), and `index.ts` hands out the one implementation in use.

- `r2.ts`: the real storage, a private Cloudflare R2 bucket reached through the S3 API.
- `memory.ts`: keeps files in memory instead. The tests use it, so they run offline and can check exactly what was saved or deleted.

`download.test.ts`, `index.test.ts`, `memory.test.ts` and `r2.test.ts` are the tests. The Architecture document records the choice of R2 under "Decisions".
