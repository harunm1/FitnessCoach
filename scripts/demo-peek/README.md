# scripts/demo-peek

The pieces behind `scripts/demo-db-peek.ts`, the read-only database view used in the live demo.

- `args.ts`: reads the email and database URL from the command line. Only the database name is passed on, so the printout can say which database it read.
- `queries.ts`: the queries. They all run inside one transaction that is set to READ ONLY first, so even a connection string with write rights cannot change a row.
- `format.ts`: turns the result into the text shown on screen, with Toronto times to the second.
- `failure.ts`: the single line printed when the peek fails. It carries only the error name, code and a fixed hint, never the message, because the message can hold the host or connection string.
- `peek.test.ts`: the Vitest tests for all of the above.
