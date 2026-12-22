# LEO Study interface

The workspace gives each recruit a clear next action and keeps the session itself quiet. Phones and desktop browsers have equal priority. Use the same words, actions and visual hierarchy at both sizes.

## Structure

- On desktop the wordmark, navigation tabs, search, class presence and account menu share a single header. Below 921px the main destinations move into a bottom dock. More opens the remaining pages.
- Ctrl or Command + K searches pages, games and code sections. Keep common activities available in the Start a session dialog. The second button on Home returns to the last activity for the current user and class.
- Show available progress, score history, streak and study recommendations before class standings. Use measured results and distinguish an empty history from a zero score. The priority filter shows up to five codes from the same assisted learning calculation used by Coaching.
- Keep sign-in compact. Registration shows Account, Class and Profile as a sequence. Preserve class requests, department selection, invites and the photo cropper.
- Use a native dialog for decisions and short tasks. On phones let the sheet open from the bottom. Keep primary actions reachable at small heights and restore focus when closing.

## Style and motion

Use the local Geist variable font, tabular numerals and thin line icons. `src/studio.css` defines the default ink surfaces, neutral borders, periwinkle actions and mint progress indicators. Use the shared variables for light mode and existing personalized themes. A player profile carries its owner's theme, including the text contrast of its details.

The tab indicator, list reveal, registration steps, dialog transitions and subtle lines at the account wordmark draw on [React Bits](https://reactbits.dev/get-started/index). The implementations use React, CSS and a small canvas. Keep ambient movement within the wordmark area. Honor the operating system's reduced motion preference and the in-app effects setting. Keep active reading and game surfaces free of decorative motion. Game timing, feedback and earned cosmetic effects remain separate.
