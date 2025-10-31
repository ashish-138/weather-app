import {
  type CitySummary,
  type ProviderAvailability,
  type ProviderOption,
  type TemperatureUnit,
  type WeatherProviderId,
  type WeatherProviderResult,
} from "./types";
import { getWeatherProvider, listAvailableProviders } from "./providers";

export interface FetchWeatherArgs {
  providerId: WeatherProviderId;
  query: string;
  units: TemperatureUnit;
  city?: CitySummary;
}

export const fetchWeather = async ({
  providerId,
  query,
  units,
  city,
}: FetchWeatherArgs): Promise<WeatherProviderResult> => {
  const provider = getWeatherProvider(providerId);
  return provider.fetchWeather({ query, units, city });
};

export const searchCities = async (
  providerId: WeatherProviderId,
  query: string,
) => {
  const provider = getWeatherProvider(providerId);
  if (!provider.searchCities) {
    return { query, results: [] };
  }
  return provider.searchCities(query);
};

export const providerOptions = (): Array<{
  meta: ProviderOption;
  availability: ProviderAvailability;
}> =>
  listAvailableProviders().map(({ provider, availability }) => ({
    meta: provider.meta,
    availability,
  }));
