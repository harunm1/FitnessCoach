# src/lib/offline

Logging sets without a connection. A set is stored on the device first and sent to the server when the browser is online again. The Architecture document describes the approach under "Decisions".

- `setQueue.ts`: the queue the session screen uses. It keeps sets on the device, replays them when online and publishes a snapshot for React. `sessionSetQueue.ts` is the one queue of the browser tab, wired to the real storage, the sync action and the lock.
- `openStore.ts`, `indexedDbStore.ts` and `queueStore.ts`: where the queue waits: IndexedDB, else localStorage, else memory for that page. Every store keeps one item per client key, so a double tap leaves one item.
- `replay.ts`: sends one user's queued sets oldest first. An item leaves the queue only when the server confirms it, and the first failure stops the run.
- `webLock.ts`: makes sure only one tab replays at a time.
- `tapGuard.ts`: ignores a second tap on Log set that follows the first too closely.
- `mergeLoggedSets.ts`: shows saved sets and waiting sets together in the exercise card.
- `stoppedSet.ts`: the pain stop rule over saved and waiting sets alike.
- `types.ts`: the shapes shared with the sync action on the server, which checks all of it again.

The `.test.ts` files test the logic; `tests/e2e/offline-sync.spec.ts` proves it in the browser.
