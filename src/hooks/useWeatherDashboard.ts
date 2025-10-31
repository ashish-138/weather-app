"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  CitySummary,
  ProviderOption,
  TemperatureUnit,
  WeatherData,
  WeatherProviderId,
  WeatherResponsePayload,
} from "@/lib/weather/types";

const DEFAULT_CITY = "";
const CACHE_PREFIX = "weather-dashboard::";
const MIN_QUERY = 2;

interface ProviderState {
  option: ProviderOption;
  available: boolean;
  reason?: string;
}

interface UseWeatherDashboardState {
  providers: ProviderState[];
  providerId: WeatherProviderId;
  setProviderId: (id: WeatherProviderId) => void;
  units: TemperatureUnit;
  setUnits: (unit: TemperatureUnit | ((prev: TemperatureUnit) => TemperatureUnit)) => void;
  searchTerm: string;
  setSearchTerm: (value: string) => void;
  suggestions: CitySummary[];
  suggestionsEmpty: boolean;
  lastSuggestionQuery: string | null;
  selectCity: (city: CitySummary) => void;
  submitSearch: (value?: string, city?: CitySummary | null) => Promise<void>;
  loading: boolean;
  searching: boolean;
  error: string | null;
  data: WeatherData | null;
  lastUpdated: string | null;
  refresh: () => Promise<void>;
  isOffline: boolean;
  clearError: () => void;
}

const getCacheKey = (provider: WeatherProviderId, query: string) =>
  `${CACHE_PREFIX}${provider}::${query.toLowerCase()}`;

const readFromCache = (
  provider: WeatherProviderId,
  query: string,
): WeatherResponsePayload | null => {
  if (typeof window === "undefined") return null;
  const key = getCacheKey(provider, query);
  const payload = window.localStorage.getItem(key);
  if (!payload) return null;
  try {
    return JSON.parse(payload) as WeatherResponsePayload;
  } catch (error) {
    console.warn("Failed to parse cached weather payload", error);
    return null;
  }
};

const writeToCache = (
  provider: WeatherProviderId,
  query: string,
  payload: WeatherResponsePayload,
) => {
  if (typeof window === "undefined") return;
  const key = getCacheKey(provider, query);
  try {
    window.localStorage.setItem(key, JSON.stringify(payload));
  } catch (error) {
    console.warn("Failed to cache weather payload", error);
  }
};

export const useWeatherDashboard = (): UseWeatherDashboardState => {
  const [providers, setProviders] = useState<ProviderState[]>([]);
  const [providerIdState, setProviderIdState] =
    useState<WeatherProviderId>("open-meteo");
  const [units, setUnits] = useState<TemperatureUnit>("metric");
  const [searchTerm, setSearchTermState] = useState(DEFAULT_CITY);
  const clearSuggestionSuppression = useCallback(() => {
    suppressSuggestionsUntilRef.current = 0;
  }, []);

  const setSearchTerm = useCallback(
    (value: string) => {
      clearSuggestionSuppression();
      setSearchTermState(value);
    },
    [clearSuggestionSuppression],
  );

  const [suggestions, setSuggestions] = useState<CitySummary[]>([]);
  const [lastSuggestionQuery, setLastSuggestionQuery] = useState<string | null>(null);
  const [suggestionsEmpty, setSuggestionsEmpty] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [data, setData] = useState<WeatherData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(false);

  const searchAbortRef = useRef<AbortController | null>(null);
  const fetchAbortRef = useRef<AbortController | null>(null);
  const initialLoadRef = useRef(false);
  const suppressSuggestionsRef = useRef(false);
  const lastQueryRef = useRef<string | null>(null);
  const lastCityRef = useRef<CitySummary | null>(null);
  const suppressSuggestionsUntilRef = useRef<number>(0);

  const providerId = providerIdState;

  const loadProviders = useCallback(async () => {
    try {
      const response = await fetch("/api/providers");
      if (!response.ok) throw new Error("Failed to load providers");
      const payload = (await response.json()) as {
        providers: Array<{
          meta: ProviderOption;
          availability: { available: boolean; reason?: string };
        }>;
      };

      const mapped: ProviderState[] = payload.providers.map(({
        meta,
        availability,
      }) => ({
        option: meta,
        available: availability.available,
        reason: availability.reason,
      }));

      setProviders(mapped);

      const firstAvailable = mapped.find((item) => item.available);
      if (firstAvailable) {
        setProviderIdState(firstAvailable.option.id);
      }
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error ? err.message : "Unable to load providers",
      );
    }
  }, []);

  const updateOfflineState = useCallback(() => {
    if (typeof navigator === "undefined") return;
    setIsOffline(!navigator.onLine);
  }, []);

  useEffect(() => {
    loadProviders();
    updateOfflineState();

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [loadProviders, updateOfflineState]);

  const fetchSuggestions = useCallback(
    async (query: string, provider: WeatherProviderId) => {
      const normalizedQuery = query.trim();
      if (normalizedQuery.length < MIN_QUERY || isOffline) {
        setSuggestions([]);
       setLastSuggestionQuery(null);
       setSuggestionsEmpty(false);
        return;
      }

      setSearching(true);
      searchAbortRef.current?.abort();
      const controller = new AbortController();
      searchAbortRef.current = controller;

      try {
        const response = await fetch(
          `/api/cities?q=${encodeURIComponent(normalizedQuery)}&provider=${provider}`,
          { signal: controller.signal },
        );

        if (!response.ok) {
          throw new Error("Unable to search cities");
        }

        const result = (await response.json()) as {
          results: CitySummary[];
        };

        setSuggestions(result.results);
       setLastSuggestionQuery(normalizedQuery);
       setSuggestionsEmpty(result.results.length === 0);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        console.warn("City search failed", err);
       setLastSuggestionQuery(normalizedQuery);
       setSuggestionsEmpty(true);
      } finally {
        setSearching(false);
      }
    },
    [isOffline],
  );

  useEffect(() => {
    const handler = setTimeout(() => {
      if (Date.now() < suppressSuggestionsUntilRef.current) {
        return;
      }

      if (suppressSuggestionsRef.current) {
        suppressSuggestionsRef.current = false;
        return;
      }

      void fetchSuggestions(searchTerm, providerId);
    }, 400);

    return () => {
      clearTimeout(handler);
      searchAbortRef.current?.abort();
    };
  }, [searchTerm, providerId, fetchSuggestions]);

  const submitSearch = useCallback(
    async (value?: string, cityOverride?: CitySummary | null) => {
      const rawInput = value ?? cityOverride?.name ?? searchTerm;
      const query = rawInput.trim();
      if (!query) {
        setError(null);
        return;
      }

      if (cityOverride) {
        lastCityRef.current = cityOverride;
      } else if (value !== undefined) {
        lastCityRef.current = null;
      }

      lastQueryRef.current = query;

      fetchAbortRef.current?.abort();
      const controller = new AbortController();
      fetchAbortRef.current = controller;

      const cached = readFromCache(providerId, query);
      if (isOffline && cached?.weather) {
        setData(cached.weather);
        setError(
          cached.provider
            ? `Offline. Showing last saved weather from ${cached.provider.name}.`
            : "Offline. Showing last saved weather.",
        );
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams({
          q: query,
          provider: providerId,
          units,
        });

        const cityData = cityOverride ?? lastCityRef.current;
        if (cityData) {
          params.set("cityId", cityData.id);
          params.set("cityName", cityData.name);
          params.set("cityLat", String(cityData.latitude));
          params.set("cityLon", String(cityData.longitude));
          if (cityData.country) params.set("cityCountry", cityData.country);
          if (cityData.region) params.set("cityRegion", cityData.region);
          if (cityData.timezone) params.set("cityTimezone", cityData.timezone);
        }

        const response = await fetch(
          `/api/weather?${params.toString()}`,
          { signal: controller.signal },
        );

        if (!response.ok) {
          const result = await response.json();
          throw new Error(result.error ?? "Failed to fetch weather");
        }

        const payload = (await response.json()) as WeatherResponsePayload;
        setData(payload.weather);
        writeToCache(providerId, query, payload);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        const message =
          err instanceof Error ? err.message : "Unable to fetch weather";
        setError(message);

        const cachedPayload = readFromCache(providerId, query);
        if (cachedPayload?.weather) {
          setData(cachedPayload.weather);
        }
      } finally {
        setLoading(false);
      }
    },
    [providerId, searchTerm, units, isOffline],
  );

  const selectCity = useCallback(
    (city: CitySummary) => {
      suppressSuggestionsRef.current = true;
      suppressSuggestionsUntilRef.current = Date.now() + 800;
      setSearchTerm(city.name);
      setSuggestions([]);
      setLastSuggestionQuery(null);
      setSuggestionsEmpty(false);
      void submitSearch(city.name, city);
    },
    [setSearchTerm, submitSearch],
  );

  const refresh = useCallback(async () => {
    if (lastQueryRef.current) {
      await submitSearch(lastQueryRef.current, lastCityRef.current ?? undefined);
    }
  }, [submitSearch]);

  useEffect(() => {
    if (!providerId) return;

    if (!initialLoadRef.current) {
      initialLoadRef.current = true;
      if (lastQueryRef.current) {
        void submitSearch(lastQueryRef.current, lastCityRef.current ?? undefined);
      }
      return;
    }

    if (lastQueryRef.current) {
      void submitSearch(lastQueryRef.current, lastCityRef.current ?? undefined);
    }
  }, [providerId, submitSearch]);

  const providerState = useMemo(
    () => providers.find((item) => item.option.id === providerId),
    [providers, providerId],
  );

  useEffect(() => {
    if (providerState && !providerState.available) {
      setError(providerState.reason ?? "Provider unavailable");
    }
  }, [providerState]);

  const clearError = useCallback(() => setError(null), []);

  const changeProvider = useCallback(
    (id: WeatherProviderId) => {
      const provider = providers.find((item) => item.option.id === id);
      if (provider && provider.available) {
        suppressSuggestionsRef.current = true;
        suppressSuggestionsUntilRef.current = Date.now() + 800;
        setSuggestions([]);
        setLastSuggestionQuery(null);
        setSuggestionsEmpty(false);
        setProviderIdState(id);
        setError(null);
      } else if (provider && !provider.available) {
        setError(provider.reason ?? "Provider unavailable");
      }
    },
    [providers],
  );

  return {
    providers,
    providerId,
    setProviderId: changeProvider,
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
    data,
    lastUpdated: data?.fetchedAt ?? null,
    refresh,
    isOffline,
    clearError,
  } satisfies UseWeatherDashboardState;
};



