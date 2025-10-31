import type { WeatherProvider, WeatherProviderId } from "../types";
import openMeteoProvider from "./openMeteo";
import openWeatherProvider from "./openWeather";

const providerRegistry: Record<WeatherProviderId, WeatherProvider> = {
  "open-meteo": openMeteoProvider,
  openweather: openWeatherProvider,
};

export const getWeatherProvider = (id: WeatherProviderId): WeatherProvider => {
  const provider = providerRegistry[id];
  if (!provider) {
    throw new Error(`Unknown weather provider: ${id}`);
  }
  return provider;
};

export const listWeatherProviders = (): WeatherProvider[] =>
  Object.values(providerRegistry);

export const listAvailableProviders = () =>
  listWeatherProviders().map((provider) => ({
    provider,
    availability: provider.availability(),
  }));
