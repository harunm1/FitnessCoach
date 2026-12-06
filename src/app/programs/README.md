# src/app/programs

The Programs page at `/programs`, where a user starts a ready-made program, built with the coach if they like, and sees their programs as folders. A saved program shows up on the next visit, so the page is built on every request.

- `page.tsx`: the page, with `ProgramBuilder` and `ProgramFolders`.
- `actions.ts`: `adaptProgram`, which adapts a template to the user, and `saveProgram`, which checks the accepted changes again and saves one plan.

The logic is in `src/lib/programs/` and the components are in `src/components/programs/`.
