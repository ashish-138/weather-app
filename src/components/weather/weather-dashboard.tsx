"use client";

import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { format } from "date-fns";
import {
  AlertTriangle,
  CalendarDays,
  Cloud,
  CloudFog,
  CloudHail,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  Loader2,
  MapPin,
  MoonStar,
  RefreshCcw,
  Search,
  Snowflake,
  Sun,
  Thermometer,
  Wind,
  WifiOff,
} from "lucide-react";
import {
  createElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useWeatherDashboard } from "@/hooks/useWeatherDashboard";
import { applyThemeToDocument, buildTheme } from "@/lib/theme";
import type {
  CitySummary,
  TemperatureUnit,
  WeatherCondition,
  WeatherProviderId,
} from "@/lib/weather/types";

const formatTemperature = (value: number, unit: TemperatureUnit) =>
  `${Math.round(value)}${unit === "metric" ? " degC" : " degF"}`;

const getConditionIcon = (condition: WeatherCondition) => {
  switch (condition) {
    case "clear-day":
      return Sun;
    case "clear-night":
      return MoonStar;
    case "partly-cloudy":
      return CloudSun;
    case "cloudy":
      return Cloud;
    case "rain":
      return CloudRain;
    case "thunderstorm":
      return CloudLightning;
    case "snow":
      return Snowflake;
    case "fog":
      return CloudFog;
    case "wind":
      return Wind;
    case "hail":
      return CloudHail;
    default:
      return Cloud;
  }
};

const StatBlock = ({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
}) => (
  <motion.div
    layout
    transition={{ type: "spring", stiffness: 300, damping: 30 }}
    className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--theme-card-border)] bg-[var(--theme-card)]/70 px-4 py-3 shadow-sm backdrop-blur"
  >
    <div className="flex items-center gap-3">
      <span className="grid size-10 place-items-center rounded-xl bg-[color-mix(in_oklab,var(--theme-accent)_15%,transparent)] text-[var(--theme-text)]">
        <Icon className="size-5" />
      </span>
      <div>
        <p className="text-sm text-[color-mix(in_oklab,var(--theme-text)_70%,transparent)]">
          {label}
        </p>
        <p className="text-base font-semibold text-[var(--theme-text)]">
          {value}
        </p>
      </div>
    </div>
  </motion.div>
);

const ProviderSelect = ({
  providers,
  active,
  onChange,
}: {
  providers: Array<{
    id: WeatherProviderId;
    name: string;
    available: boolean;
    reason?: string;
  }>;
  active: WeatherProviderId;
  onChange: (id: WeatherProviderId) => void;
}) => (
  <div className="flex flex-wrap gap-2">
    {providers.map((provider) => (
      <motion.button
        layout
        key={provider.id}
        onClick={() => provider.available && onChange(provider.id)}
        className={clsx(
          "rounded-full px-4 py-2 text-sm font-medium transition",
          provider.available
            ? "bg-[color-mix(in_oklab,var(--theme-accent)_12%,transparent)] text-[var(--theme-text)] hover:bg-[color-mix(in_oklab,var(--theme-accent)_20%,transparent)]"
            : "cursor-not-allowed border border-dashed border-[var(--theme-card-border)] text-[color-mix(in_oklab,var(--theme-text)_50%,transparent)]",
          provider.id === active && provider.available
            ? "shadow-[0_0_0_2px_rgba(255,255,255,0.3)]"
            : "shadow-none",
        )}
        disabled={!provider.available}
        title={provider.available ? provider.name : provider.reason}
        type="button"
        whileTap={{ scale: provider.available ? 0.97 : 1 }}
      >
        {provider.name}
      </motion.button>
    ))}
  </div>
);

const UnitToggle = ({
  unit,
  onChange,
}: {
  unit: TemperatureUnit;
  onChange: (unit: TemperatureUnit) => void;
}) => (
  <div className="inline-flex items-center rounded-full border border-[var(--theme-card-border)] bg-[var(--theme-card)] p-1 text-sm shadow-sm">
    {["metric", "imperial"].map((option) => {
      const isActive = unit === option;
      return (
        <motion.button
          key={option}
          type="button"
          onClick={() => onChange(option as TemperatureUnit)}
          whileTap={{ scale: 0.95 }}
          className={clsx(
            "rounded-full px-3 py-1 transition",
            isActive
              ? "bg-[color-mix(in_oklab,var(--theme-accent)_30%,transparent)] text-[var(--theme-text)]"
              : "text-[color-mix(in_oklab,var(--theme-text)_70%,transparent)] hover:text-[var(--theme-text)]",
          )}
        >
          {option === "metric" ? "-C" : "-F"}
        </motion.button>
      );
    })}
  </div>
);

export const WeatherDashboard = () => {
  const {
    providers,
    providerId,
    setProviderId,
    units,
    setUnits,
    searchTerm,
    setSearchTerm,
    suggestions,
    suggestionsEmpty,
    lastSuggestionQuery,
    selectCity,
    submitSearch,
    loading,
    searching,
    error,
    clearError,
    data,
    lastUpdated,
    refresh,
    isOffline,
  } = useWeatherDashboard();

  const [showShortcuts, setShowShortcuts] = useState(false);
  const [activeSuggestion, setActiveSuggestionState] = useState<number>(-1);
  const activeSuggestionRef = useRef<number>(-1);

  const setActiveSuggestionIndex = useCallback((index: number) => {
    activeSuggestionRef.current = index;
    setActiveSuggestionState(index);
  }, []);

  useEffect(() => {
    if (!data) return;
    const palette = buildTheme(
      data.current.condition,
      data.current.temperatureC,
    );
    applyThemeToDocument(palette, data.current.condition);
  }, [data]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "/" && event.ctrlKey) {
        event.preventDefault();
        const input = document.querySelector<HTMLInputElement>(
          "#city-search",
        );
        input?.focus();
      }
      if (event.key === "?" && event.shiftKey && event.ctrlKey) {
        event.preventDefault();
        setShowShortcuts((prev) => !prev);
      }
      if ((event.key === "r" || event.key === "R") && event.ctrlKey) {
        event.preventDefault();
        void refresh();
      }
      if ((event.key === "u" || event.key === "U") && event.ctrlKey) {
        event.preventDefault();
        setUnits((prev) => (prev === "metric" ? "imperial" : "metric"));
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [refresh, setUnits]);

  const providersForUi = useMemo(
    () =>
      providers.map((provider) => ({
        id: provider.option.id,
        name: provider.option.name,
        available: provider.available,
        reason: provider.reason,
      })),
    [providers],
  );


  const suggestionListId = "city-search-suggestions";
  const trimmedSearchTerm = searchTerm.trim();
  const normalizedActiveSuggestion =
    activeSuggestion >= 0 && activeSuggestion < suggestions.length
      ? activeSuggestion
      : -1;

  const activeSuggestionId =
    normalizedActiveSuggestion >= 0 && suggestions[normalizedActiveSuggestion]
      ? `city-suggestion-${suggestions[normalizedActiveSuggestion].id}`
      : undefined;
  const currentCondition = data?.current.condition ?? ("clear-day" as WeatherCondition);
  const conditionIconElement = useMemo(
    () =>
      createElement(getConditionIcon(currentCondition), {
        className: "size-12",
      }),
    [currentCondition],
  );

  const handleSelectSuggestion = useCallback(
    (city: CitySummary) => {
      selectCity(city);
      setActiveSuggestionIndex(-1);
      void submitSearch(undefined, city);
    },
    [selectCity, setActiveSuggestionIndex, submitSearch],
  );

  const currentTemperature = data
    ? units === "metric"
      ? data.current.temperatureC
      : data.current.temperatureF
    : null;

  const feelsLike = data
    ? units === "metric"
      ? data.current.feelsLikeC
      : data.current.feelsLikeF
    : null;

  const windSpeed = data
    ? units === "metric"
      ? `${Math.round(data.current.windSpeedKph)} km/h`
      : `${Math.round(data.current.windSpeedMph)} mph`
    : null;

  const forecast = data?.forecast ?? [];

  return (
    <div className="min-h-screen bg-gradient-to-br from-[var(--theme-gradient-start)] to-[var(--theme-gradient-end)] text-[var(--theme-text)] transition-colors duration-500">
      <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-8 px-4 pb-16 pt-10 sm:px-8">
        <motion.header
          layout
          className="flex flex-col gap-6 rounded-3xl border border-white/10 bg-black/5 p-6 backdrop-blur-md lg:flex-row lg:items-center lg:justify-between"
        >
          <div className="space-y-2">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-white/80">
              Weather Dashboard
            </p>
            <h1 className="text-3xl font-semibold sm:text-4xl">
              Today&apos;s climate,
            </h1>
            <p className="max-w-xl text-sm text-white/75 sm:text-base">
              Search any city, compare data providers, and explore forecasts with responsive theming that adapts to the weather itself.
            </p>
          </div>
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
            <UnitToggle unit={units} onChange={setUnits} />
            <motion.button
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={() => void refresh()}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--theme-card-border)] bg-[var(--theme-card)] px-4 py-2 text-sm font-medium text-[var(--theme-text)] transition hover:bg-[color-mix(in_oklab,var(--theme-accent)_20%,transparent)]"
            >
              <RefreshCcw className={clsx("size-4", loading && "animate-spin")}
              />
              Refresh
            </motion.button>
          </div>
        </motion.header>

        <motion.section
          layout
          className="rounded-3xl border border-[var(--theme-card-border)] bg-[var(--theme-card)]/80 p-6 shadow-xl backdrop-blur-lg"
        >
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="w-full lg:max-w-lg">
              <label htmlFor="city-search" className="sr-only">
                Search for a city
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[color-mix(in_oklab,var(--theme-text)_60%,transparent)]" />
                <input
                  id="city-search"
                  type="search"
                  placeholder="Search for a city"
                                  value={searchTerm}
                  onChange={(event) => {
                    clearError();
                    setSearchTerm(event.target.value);
                    setActiveSuggestionIndex(-1);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowDown") {
                      const total = suggestions.length;
                      if (total === 0) return;
                      const current = activeSuggestionRef.current;
                      const normalized =
                        current >= 0 && current < total ? current : -1;
                      const next =
                        normalized === -1 ? 0 : (normalized + 1) % total;
                      setActiveSuggestionIndex(next);
                      event.preventDefault();
                      return;
                    }
                    if (event.key === "ArrowUp") {
                      const total = suggestions.length;
                      if (total === 0) return;
                      const current = activeSuggestionRef.current;
                      const normalized =
                        current >= 0 && current < total ? current : total;
                      const next =
                        normalized <= 0 ? total - 1 : normalized - 1;
                      setActiveSuggestionIndex(next);
                      event.preventDefault();
                      return;
                    }
                    if (event.key === "Enter") {
                      const current = activeSuggestionRef.current;
                      if (current >= 0 && current < suggestions.length) {
                        event.preventDefault();
                        handleSelectSuggestion(
                          suggestions[current],
                        );
                        return;
                      }
                      event.preventDefault();
                      void submitSearch();
                    }
                  }}
                  className="w-full rounded-2xl border border-[var(--theme-card-border)] bg-black/10 py-4 pl-12 pr-4 text-base text-[var(--theme-text)] shadow-inner outline-none transition focus:border-[color-mix(in_oklab,var(--theme-accent)_60%,transparent)] focus:ring-2 focus:ring-[color-mix(in_oklab,var(--theme-accent)_45%,transparent)]"
                  autoComplete="off"
                  spellCheck={false}
                  role="combobox"
                  aria-expanded={suggestions.length > 0}
                  aria-autocomplete="list"
                  aria-controls={suggestions.length > 0 ? suggestionListId : undefined}
                  aria-activedescendant={activeSuggestionId}
                />
                {searching && (
                  <Loader2 className="absolute right-4 top-1/2 size-4 -translate-y-1/2 animate-spin text-[var(--theme-text)]" />
                )}
              </div>
              <AnimatePresence>
                {suggestions.length > 0 && (
                  <motion.ul
                    role="listbox"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18 }}
                    className="mt-2 divide-y divide-[var(--theme-card-border)] overflow-hidden rounded-2xl border border-[var(--theme-card-border)] bg-[var(--theme-card)] shadow-lg"
                  >
                    {suggestions.map((suggestion, index) => {
                      const suggestionId = `city-suggestion-${suggestion.id}`;
                      const isActive = index === normalizedActiveSuggestion;

                      return (
                        <li key={suggestion.id}>
                          <button
                            id={suggestionId}
                            type="button"
                            role="option"
                            aria-selected={isActive}
                            onMouseEnter={() => setActiveSuggestionIndex(index)}
                            onFocus={() => setActiveSuggestionIndex(index)}
                            onClick={() => handleSelectSuggestion(suggestion)}
                            className={clsx(
                              "w-full px-4 py-3 text-left text-sm text-[var(--theme-text)] transition",
                              isActive
                                ? "bg-[color-mix(in_oklab,var(--theme-accent)_25%,transparent)]"
                                : "hover:bg-[color-mix(in_oklab,var(--theme-accent)_20%,transparent)]",
                            )}
                          >
                            <span className="font-medium">
                              {suggestion.name}
                            </span>
                            {suggestion.region ? `, ${suggestion.region}` : ""}
                            {suggestion.country ? ` - ${suggestion.country}` : ""}
                          </button>
                        </li>
                      );
                    })}
                  </motion.ul>
                )}
              </AnimatePresence>
              {!searching && trimmedSearchTerm.length >= 2 && suggestionsEmpty && lastSuggestionQuery === trimmedSearchTerm && (
                  <p className="mt-2 rounded-xl border border-[var(--theme-card-border)] bg-[var(--theme-card)]/80 px-4 py-3 text-sm text-[color-mix(in_oklab,var(--theme-text)_70%,transparent)]">
                    No city found. Try a different name.
                  </p>
                )}
            </div>

            <div className="flex-1 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[color-mix(in_oklab,var(--theme-text)_65%,transparent)]">
                Data Source
              </p>
              <ProviderSelect
                providers={providersForUi}
                active={providerId}
                onChange={setProviderId}
              />
              {isOffline && (
                <p className="inline-flex items-center gap-2 rounded-full border border-yellow-400/30 bg-yellow-400/10 px-3 py-2 text-xs text-yellow-100">
                  <WifiOff className="size-4" /> Offline mode. Showing cached data when available.
                </p>
              )}
            </div>
          </div>
          <AnimatePresence>
            {error && (
              <motion.div
                role="alert"
                aria-live="polite"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                className="mt-4 flex items-center gap-2 rounded-2xl border border-red-400/40 bg-red-400/15 px-4 py-3 text-sm text-red-50"
              >
                <AlertTriangle className="size-4" />
                <span>{error}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.section>

        <section className="grid gap-6 lg:grid-cols-[2fr_1fr]">
          <motion.div
            layout
            className="relative overflow-hidden rounded-3xl border border-[var(--theme-card-border)] bg-[var(--theme-card)]/90 p-6 shadow-xl backdrop-blur"
          >
            <AnimatePresence>
              {loading && (
                <motion.div
                  key="loading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 z-10 grid place-items-center bg-black/20 backdrop-blur-sm"
                >
                  <Loader2 className="size-10 animate-spin text-white" />
                </motion.div>
              )}
            </AnimatePresence>
            {data ? (
              <motion.div
                key={data.fetchedAt}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: "easeOut" }}
                className="flex flex-col gap-8"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-2">
                    <p className="inline-flex items-center gap-2 text-sm text-[color-mix(in_oklab,var(--theme-text)_70%,transparent)]">
                      <MapPin className="size-4" />
                      {data.location.name}
                      {data.location.region ? `, ${data.location.region}` : ""}
                      {data.location.country ? ` - ${data.location.country}` : ""}
                    </p>
                    <h2 className="text-5xl font-semibold sm:text-6xl">
                      {currentTemperature !== null
                        ? formatTemperature(currentTemperature, units)
                        : "--"}
                    </h2>
                    <p className="flex items-center gap-2 text-lg text-[color-mix(in_oklab,var(--theme-text)_80%,transparent)]">
                      {data.current.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="grid size-24 place-items-center rounded-3xl bg-[color-mix(in_oklab,var(--theme-accent)_20%,transparent)] text-[var(--theme-text)]">
                      {conditionIconElement}
                    </span>
                    <div className="space-y-1 text-sm text-[color-mix(in_oklab,var(--theme-text)_70%,transparent)]">
                      <p>
                        Feels like {feelsLike !== null ? formatTemperature(feelsLike, units) : "--"}
                      </p>
                      <p>Humidity {data.current.humidity}%</p>
                      <p>Wind {windSpeed ?? "--"}</p>
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <StatBlock
                    label="Humidity"
                    value={`${data.current.humidity}%`}
                    icon={Droplets}
                  />
                  <StatBlock
                    label="Wind"
                    value={windSpeed ?? "--"}
                    icon={Wind}
                  />
                  <StatBlock
                    label="Pressure"
                    value={
                      data.current.pressureHpa
                        ? `${Math.round(data.current.pressureHpa)} hPa`
                        : "-"
                    }
                    icon={Thermometer}
                  />
                  <StatBlock
                    label="Sunrise / Sunset"
                    value={
                      data.current.sunrise && data.current.sunset
                        ? `${format(new Date(data.current.sunrise), "p")} - ${format(new Date(data.current.sunset), "p")}`
                        : "-"
                    }
                    icon={Sun}
                  />
                </div>
              </motion.div>
            ) : (
              <div className="grid min-h-[280px] place-items-center text-center text-sm text-[color-mix(in_oklab,var(--theme-text)_75%,transparent)]">
                {loading ? "Loading weather..." : "Search for a city to see the weather overview."}
              </div>
            )}
          </motion.div>

          <aside className="space-y-4">
            <motion.div
              layout
              className="rounded-3xl border border-[var(--theme-card-border)] bg-[var(--theme-card)]/90 p-6 shadow-xl backdrop-blur"
            >
              <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.3em] text-[color-mix(in_oklab,var(--theme-text)_65%,transparent)]">
                <CalendarDays className="size-4" /> Forecast
              </h3>
              <div className="flex flex-col gap-3">
                <AnimatePresence initial={false}>
                  {forecast.map((day) => {
                    const DayIcon = getConditionIcon(day.condition);
                    const max = units === "metric" ? day.maxTempC : day.maxTempF;
                    const min = units === "metric" ? day.minTempC : day.minTempF;
                    return (
                      <motion.div
                        key={day.date}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 8 }}
                        className="flex items-center justify-between rounded-2xl border border-[var(--theme-card-border)] bg-black/5 px-4 py-3 text-sm"
                      >
                        <div className="flex items-center gap-3 text-[var(--theme-text)]">
                          <DayIcon className="size-5" />
                          <span className="font-medium">
                            {format(new Date(day.date), "EEE")}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-[color-mix(in_oklab,var(--theme-text)_70%,transparent)]">
                          <span>{formatTemperature(max, units)}</span>
                          <span className="text-xs">/</span>
                          <span>{formatTemperature(min, units)}</span>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
                {forecast.length === 0 && (
                  <p className="text-sm text-[color-mix(in_oklab,var(--theme-text)_70%,transparent)]">
                    Forecast data will appear after your first search.
                  </p>
                )}
              </div>
            </motion.div>

            <motion.div
              layout
              className="rounded-3xl border border-[var(--theme-card-border)] bg-[var(--theme-card)]/80 p-6 text-sm text-[color-mix(in_oklab,var(--theme-text)_75%,transparent)] shadow-xl backdrop-blur"
            >
              <h3 className="mb-3 text-sm font-semibold text-[var(--theme-text)]">
                Keyboard shortcuts
              </h3>
              <ul className="space-y-2">
                <li className="flex items-center justify-between">
                  <span>Focus search</span>
                  <span className="flex items-center gap-1">
                    <kbd className="rounded bg-black/30 px-2 py-1 text-xs text-white/80">Ctrl</kbd>
                    <span>+</span>
                    <kbd className="rounded bg-black/30 px-2 py-1 text-xs text-white/80">/</kbd>
                  </span>
                </li>
                <li className="flex items-center justify-between">
                  <span>Toggle shortcuts</span>
                  <span className="flex items-center gap-1">
                    <kbd className="rounded bg-black/30 px-2 py-1 text-xs text-white/80">Ctrl</kbd>
                    <span>+</span>
                    <kbd className="rounded bg-black/30 px-2 py-1 text-xs text-white/80">Shift</kbd>
                    <span>+</span>
                    <kbd className="rounded bg-black/30 px-2 py-1 text-xs text-white/80">?</kbd>
                  </span>
                </li>
                <li className="flex items-center justify-between">
                  <span>Refresh weather</span>
                  <span className="flex items-center gap-1">
                    <kbd className="rounded bg-black/30 px-2 py-1 text-xs text-white/80">Ctrl</kbd>
                    <span>+</span>
                    <kbd className="rounded bg-black/30 px-2 py-1 text-xs text-white/80">R</kbd>
                  </span>
                </li>
                <li className="flex items-center justify-between">
                  <span>Toggle units</span>
                  <span className="flex items-center gap-1">
                    <kbd className="rounded bg-black/30 px-2 py-1 text-xs text-white/80">Ctrl</kbd>
                    <span>+</span>
                    <kbd className="rounded bg-black/30 px-2 py-1 text-xs text-white/80">U</kbd>
                  </span>
                </li>
              </ul>
            </motion.div>
          </aside>
        </section>

        {lastUpdated && (
          <p className="text-xs text-[color-mix(in_oklab,var(--theme-text)_60%,transparent)]">
            Last updated {format(new Date(lastUpdated), "PPpp")}
          </p>
        )}
      </div>

      <AnimatePresence>
        {showShortcuts && (
          <motion.div
            className="fixed inset-0 z-40 grid place-items-center bg-black/60 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 22 }}
              className="w-full max-w-lg space-y-6 rounded-3xl border border-[var(--theme-card-border)] bg-[var(--theme-overlay)] p-8 text-[var(--theme-text)] shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold">Keyboard reference</h2>
                <button
                  type="button"
                  className="rounded-full border border-[var(--theme-card-border)] px-3 py-1 text-sm text-[var(--theme-text)]"
                  onClick={() => setShowShortcuts(false)}
                >
                  Close
                </button>
              </div>
              <div className="grid gap-4">
                <div className="flex items-center justify-between rounded-2xl border border-[var(--theme-card-border)] bg-black/10 px-4 py-3">
                  <span>Focus search</span>
                  <span className="flex items-center gap-1">
                    <kbd className="rounded bg-black/40 px-2 py-1 text-xs text-white/80">Ctrl</kbd>
                    <span>+</span>
                    <kbd className="rounded bg-black/40 px-2 py-1 text-xs text-white/80">/</kbd>
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-2xl border border-[var(--theme-card-border)] bg-black/10 px-4 py-3">
                  <span>Refresh weather</span>
                  <span className="flex items-center gap-1">
                    <kbd className="rounded bg-black/40 px-2 py-1 text-xs text-white/80">Ctrl</kbd>
                    <span>+</span>
                    <kbd className="rounded bg-black/40 px-2 py-1 text-xs text-white/80">R</kbd>
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-2xl border border-[var(--theme-card-border)] bg-black/10 px-4 py-3">
                  <span>Toggle units</span>
                  <span className="flex items-center gap-1">
                    <kbd className="rounded bg-black/40 px-2 py-1 text-xs text-white/80">Ctrl</kbd>
                    <span>+</span>
                    <kbd className="rounded bg-black/40 px-2 py-1 text-xs text-white/80">U</kbd>
                  </span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default WeatherDashboard;









