# Weather Dashboard

Adaptive weather experience built with Next.js 16, TypeScript, and Tailwind CSS. Search any city, compare multiple data providers, and let the UI respond to real conditions with animated themes, keyboard navigation, and graceful offline fallbacks.

## Highlights
- City search with typeahead suggestions backed by the Open-Meteo geocoding API.
- Provider switcher supporting Open-Meteo out of the box and OpenWeather when an API key is supplied.
- Celsius/Fahrenheit toggle, rich current conditions, five day forecast, and detailed stats cards.
- Dynamic theming driven by weather conditions and temperature, with Framer Motion transitions.
- Offline aware behaviour that reads from localStorage when the network drops and surfaces status messaging.
- Accessible states, keyboard shortcuts (Ctrl+/ etc.), and error handling with friendly messaging.

## Tech Stack
- Next.js 16 (App Router) with TypeScript
- Tailwind CSS v4 and CSS variables for theming
- Framer Motion for animated transitions
- Zod for API response validation
- Lucide icons and small utility helpers (clsx, date-fns)

## Key Structure
```
src/
  app/            // routes, API handlers, layout
  components/     // weather dashboard UI pieces
  hooks/          // useWeatherDashboard state + offline cache logic
  lib/weather/    // provider adapters, shared types, theming helpers
```

## Requirements
- Node.js 18.18+ (Next.js 16 minimum) or Node.js 20.x LTS
- npm 9+
- Modern browser with localStorage enabled for offline caching

## Quick Start
1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env.local` (create the file if it does not exist)
3. (Optional) Add provider secrets such as `OPENWEATHER_API_KEY`
4. Launch the dev server: `npm run dev`
5. Visit the dashboard: `http://localhost:3000`

The app hot-reloads while editing files under `src/`.

### Environment Variables
- `OPENWEATHER_API_KEY` (optional) – enables the OpenWeather data provider. Without it the provider toggle stays disabled and the app keeps using Open-Meteo.

Example `.env.local` contents:
```bash
OPENWEATHER_API_KEY=your-openweather-key
```

### Quality Checks
- `npm run lint` – ESLint with TypeScript-aware rules
- `npm run build` – production build plus TypeScript type-checking

## Weather Providers
The app normalises weather data through adapter modules (`src/lib/weather/providers`).
- **Open-Meteo** powers searches, current conditions, and the five day outlook by default.
- **OpenWeather** becomes available once `OPENWEATHER_API_KEY` is provided. The UI reflects availability and caches previous results per provider.

## Keyboard Shortcuts
- `Ctrl + /` - focus the city search input
- `Ctrl + Shift + ?` - toggle the shortcuts overlay
- `Ctrl + R` - refresh the current weather payload
- `Ctrl + U` - toggle units between degC and degF

## Offline Behaviour
Successful responses are stored in `localStorage` (keyed by provider + query). When the browser goes offline the dashboard surfaces the most recent cached payload and displays a notice.

## Cloudflare Workers Deployment
This project ships with OpenNext tooling to target Cloudflare Workers.

### Prerequisites
- Cloudflare account with Workers access
- `wrangler` authenticated locally (`npx wrangler login`)
- Optional: `OPENWEATHER_API_KEY` configured as a Worker secret (`wrangler secret put OPENWEATHER_API_KEY`)

### Build & Deploy
1. Build the Worker bundle: `npm run build:workers`
2. Deploy to Cloudflare: `npm run deploy:workers`
3. Preview locally (emulates Workers): `npm run preview:workers`

> **Note:** Cloudflare's `workerd` binary requires glibc ≥ 2.32. If `npm run preview:workers` fails with `GLIBC_2.32 not found`, run the command inside a container or environment that provides a newer glibc (e.g. Docker image `debian:bookworm`, Ubuntu 22.04+), or upgrade the host OS.

`wrangler.toml` already points to the OpenNext worker output:
```toml
name = "weather-dashboard"
main = ".open-next/worker/index.mjs"
assets = { directory = ".open-next/assets" }
compatibility_date = "2024-10-01"
compatibility_flags = ["nodejs_compat"]
```

Update `account_id`, `routes`, and any production `vars` in `wrangler.toml` before deployment. Secrets such as `OPENWEATHER_API_KEY` should be managed via `wrangler secret put` rather than plain `[vars]` entries.

### Deployment Flow Summary
- `npm run build:workers` generates `.open-next/` (Cloudflare-ready output)
- `npm run deploy:workers` uploads the worker and asset bundle
- `npm run preview:workers` serves the bundled Worker locally for smoke testing

## Testing Ideas / Next Steps
- Add integration tests for API routes (e.g. via Vitest + MSW).
- Extend forecast cards with precipitation chance or UV index when providers expose it.
- Consider persisting user preferences (units/provider) in localStorage for returning users.

## Support
If you run into issues or have ideas for improvements, file them via GitHub Issues or reach out to the project maintainer.

Enjoy exploring the weather!
