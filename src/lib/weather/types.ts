export type WeatherProviderId = "open-meteo" | "openweather";

export interface ProviderOption {
  id: WeatherProviderId;
  name: string;
  description: string;
  requiresKey?: boolean;
  docsUrl?: string;
}

export type TemperatureUnit = "metric" | "imperial";

export type WeatherCondition =
  | "clear-day"
  | "clear-night"
  | "partly-cloudy"
  | "cloudy"
  | "rain"
  | "thunderstorm"
  | "snow"
  | "fog"
  | "wind"
  | "hail";

export interface WeatherLocation {
  name: string;
  country?: string;
  region?: string;
  latitude: number;
  longitude: number;
  timezone: string;
}

export interface WeatherCurrent {
  temperatureC: number;
  temperatureF: number;
  feelsLikeC: number;
  feelsLikeF: number;
  humidity: number;
  pressureHpa?: number;
  windSpeedKph: number;
  windSpeedMph: number;
  windDirection: number;
  condition: WeatherCondition;
  description: string;
  iconCode: string;
  sunrise?: string;
  sunset?: string;
}

export interface WeatherForecastDay {
  date: string; // ISO date string
  minTempC: number;
  minTempF: number;
  maxTempC: number;
  maxTempF: number;
  condition: WeatherCondition;
  description: string;
}

export interface WeatherData {
  location: WeatherLocation;
  current: WeatherCurrent;
  forecast: WeatherForecastDay[];
  provider: WeatherProviderId;
  fetchedAt: string; // ISO string
}

export interface WeatherProviderResult {
  data: WeatherData;
  attribution?: string;
}

export interface ProviderAvailability {
  available: boolean;
  reason?: string;
}

export interface WeatherProvider {
  id: WeatherProviderId;
  meta: ProviderOption;
  availability(): ProviderAvailability;
  fetchWeather(params: ProviderFetchParams): Promise<WeatherProviderResult>;
  searchCities?(query: string): Promise<CitySearchResult>;
}

export interface ProviderFetchParams {
  query: string;
  units: TemperatureUnit;
  city?: CitySummary;
}

export interface CitySearchResult {
  query: string;
  results: CitySummary[];
}

export interface CitySummary {
  id: string;
  name: string;
  country?: string;
  region?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

export interface WeatherResponsePayload {
  weather: WeatherData;
  attribution?: string;
  provider: ProviderOption;
}

export interface WeatherErrorPayload {
  error: string;
  status?: number;
  provider?: WeatherProviderId;
}

export type WeatherApiResponse = WeatherResponsePayload | WeatherErrorPayload;
