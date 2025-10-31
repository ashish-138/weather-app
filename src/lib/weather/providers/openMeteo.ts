import { z } from "zod";
import {
  type CitySearchResult,
  type CitySummary,
  type ProviderFetchParams,
  type WeatherProvider,
  type WeatherProviderResult,
} from "../types";
import { cToF, interpretWeatherCode, kphToMph, mphToKph, round } from "../utils";

const GEOCODE_ENDPOINT = "https://geocoding-api.open-meteo.com/v1/search";
const WEATHER_ENDPOINT = "https://api.open-meteo.com/v1/forecast";

const geocodeSchema = z
  .object({
    results: z
      .array(
        z.object({
          id: z.number(),
          name: z.string(),
          latitude: z.number(),
          longitude: z.number(),
          country: z.string().optional(),
          admin1: z.string().optional(),
          timezone: z.string().optional(),
        }),
      )
      .default([]),
  })
  .passthrough();

const forecastSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string(),
  current: z.object({
    temperature_2m: z.number(),
    apparent_temperature: z.number(),
    relative_humidity_2m: z.number(),
    surface_pressure: z.number().optional(),
    wind_speed_10m: z.number(),
    wind_direction_10m: z.number().optional(),
    weather_code: z.number(),
    sunrise: z.string().optional(),
    sunset: z.string().optional(),
  }),
  daily: z.object({
    time: z.array(z.string()),
    temperature_2m_max: z.array(z.number()),
    temperature_2m_min: z.array(z.number()),
    weather_code: z.array(z.number()),
    sunrise: z.array(z.string()).optional(),
    sunset: z.array(z.string()).optional(),
  }),
});

const fetchJson = async <T>(url: string, schema: z.ZodSchema<T>): Promise<T> => {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "WeatherDashboard/1.0 (+https://weather-dashboard.dev)",
    },
  });

  if (!response.ok) {
    throw new Error(`Open-Meteo responded with ${response.status}`);
  }

  const data = await response.json();
  return schema.parse(data);
};

const buildCitySummary = (
  entry: z.infer<typeof geocodeSchema>["results"][number],
): CitySummary => ({
  id: String(entry.id),
  name: entry.name,
  country: entry.country,
  region: entry.admin1,
  latitude: entry.latitude,
  longitude: entry.longitude,
  timezone: entry.timezone,
});

const openMeteoProvider: WeatherProvider = {
  id: "open-meteo",
  meta: {
    id: "open-meteo",
    name: "Open-Meteo",
    description: "Forecasts powered by the free Open-Meteo API",
    docsUrl: "https://open-meteo.com/",
  },
  availability: () => ({ available: true }),
  async fetchWeather({ query, units, city }: ProviderFetchParams): Promise<WeatherProviderResult> {
    let location = city;

    if (!location) {
      const searchResult = await this.searchCities?.(query);
      location = searchResult?.results[0];
    }

    if (!location) {
      throw new Error(`No locations found for "${query}"`);
    }

    const params = new URLSearchParams({
      latitude: String(location.latitude),
      longitude: String(location.longitude),
      current: [
        "temperature_2m",
        "apparent_temperature",
        "relative_humidity_2m",
        "surface_pressure",
        "wind_speed_10m",
        "wind_direction_10m",
        "weather_code",
      ].join(","),
      daily: [
        "temperature_2m_max",
        "temperature_2m_min",
        "weather_code",
        "sunrise",
        "sunset",
      ].join(","),
      timezone: "auto",
      forecast_days: "7",
      wind_speed_unit: units === "imperial" ? "mph" : "kmh",
    });

    const forecast = await fetchJson(
      `${WEATHER_ENDPOINT}?${params.toString()}`,
      forecastSchema,
    );

    const { condition, description } = interpretWeatherCode(
      forecast.current.weather_code,
    );

    const rawWind = forecast.current.wind_speed_10m;
    const windSpeedKph =
      units === "imperial" ? mphToKph(rawWind) : rawWind;
    const windSpeedMph =
      units === "imperial" ? rawWind : kphToMph(rawWind);

    const data = {
      location: {
        name: location.name,
        country: location.country,
        region: location.region,
        latitude: forecast.latitude,
        longitude: forecast.longitude,
        timezone: location.timezone ?? forecast.timezone,
      },
      current: {
        temperatureC: forecast.current.temperature_2m,
        temperatureF: cToF(forecast.current.temperature_2m),
        feelsLikeC: forecast.current.apparent_temperature,
        feelsLikeF: cToF(forecast.current.apparent_temperature),
        humidity: forecast.current.relative_humidity_2m,
        pressureHpa: forecast.current.surface_pressure
          ? round(forecast.current.surface_pressure)
          : undefined,
        windSpeedKph: round(windSpeedKph, 1),
        windSpeedMph: round(windSpeedMph, 1),
        windDirection: forecast.current.wind_direction_10m ?? 0,
        condition,
        description,
        iconCode: String(forecast.current.weather_code),
        sunrise: forecast.daily.sunrise?.[0],
        sunset: forecast.daily.sunset?.[0],
      },
      forecast: forecast.daily.time.slice(0, 5).map((date, index) => {
        const { condition: dailyCondition, description: dailyDescription } =
          interpretWeatherCode(forecast.daily.weather_code[index]);

        const maxC = forecast.daily.temperature_2m_max[index];
        const minC = forecast.daily.temperature_2m_min[index];

        return {
          date,
          minTempC: minC,
          minTempF: cToF(minC),
          maxTempC: maxC,
          maxTempF: cToF(maxC),
          condition: dailyCondition,
          description: dailyDescription,
        };
      }),
      provider: this.id,
      fetchedAt: new Date().toISOString(),
    };

    return {
      data,
      attribution: "Weather data by Open-Meteo",
    } satisfies WeatherProviderResult;
  },
  async searchCities(query: string): Promise<CitySearchResult> {
    const params = new URLSearchParams({
      name: query,
      count: "5",
      format: "json",
    });

    const data = await fetchJson(
      `${GEOCODE_ENDPOINT}?${params.toString()}`,
      geocodeSchema,
    );

    const results = data.results.map(buildCitySummary);

    return { query, results } satisfies CitySearchResult;
  },
};

export default openMeteoProvider;
