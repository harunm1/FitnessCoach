# src/components/nav

The app shell: a fixed sidebar from 1024 px wide and a menu sheet below that, on every signed-in page.

- `nav-links.tsx`: the list of pages and the links built from it.
- `AppNav.tsx`: the sidebar. `SidebarFoot.tsx` is the foot of the sidebar and the phone menu, with the user's photo and name, the theme toggle and sign out.
- `MobileNav.tsx`: the menu sheet for narrow screens.

`AppNav.test.tsx`, `MobileNav.test.tsx` and `shellTokens.test.ts` are the tests; `tests/e2e/nav-layout.spec.ts` checks the layout in the browser.
