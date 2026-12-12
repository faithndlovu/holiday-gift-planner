# Holiday gift planner

Plan gifts, budgets and wish lists for the people you love.

## Run it

Open `index.html` in any modern browser. No install or build step.
An internet connection loads the fonts (Google Fonts); everything else is in the file.

## Features

- People with a relationship, budget and colour
- Gifts with price, shop, link and notes, moved along Idea → Bought → Wrapped → Given
- Wish list per person, with one tap to turn a wish into a gift idea
- Budget overview: total, planned, spent and left, with meters per person and overall
- Shopping list of everything still to buy, grouped by shop, with checkboxes
- Countdown to the gift day, with your own date, occasion and currency
- Search, undo after deleting, light and dark mode, and a layout that fits phones

## Storage

Run locally, your list is saved in the browser's `localStorage` (clearing site data erases it).
Published as a Claude artifact, it saves to the artifact's database, private to each signed-in person.

## Files

- `index.html` – page markup
- `css/style.css` – all styles (light and dark themes, layout, print)
- `js/theme.js` – applies the saved theme before the page draws
- `js/app.js` – app logic: rendering, dialogs, saving
- `screenshot.png` – how it looks
