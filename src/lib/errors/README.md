# src/lib/errors

`requestErrorLog.ts` builds the one log line written for a server error: the route template, error kind, method and digest. It leaves out the message, the real path (which can hold ids or query values) and the headers, so no personal data reaches the log. `src/instrumentation.ts` writes the line, and the same digest is shown to the user as the "Error id". `requestErrorLog.test.ts` tests it.
