import { z } from "zod";
import {
  type CitySearchResult,
  type CitySummary,
  type ProviderAvailability,
  type ProviderFetchParams,
  type WeatherProvider,
  type WeatherProviderResult,
} from "../types";
import { cToF, kphToMph, mphToKph, round } from "../utils";
import type { WeatherCondition } from "../types";

const API_BASE = "https://dataservice.accuweather.com";
const API_KEY = process.env.ACUWEATHER_API_KEY ?? "";

const searchSchema = z
  .array(
    z.object({
      Key: z.string(),
      LocalizedName: z.string(),
      Country: z
        .object({
          ID: z.string().optional(),
          LocalizedName: z.string().optional(),
        })
        .optional(),
      AdministrativeArea: z
        .object({
          LocalizedName: z.string().optional(),
        })
        .optional(),
      GeoPosition: z.object({
        Latitude: z.number(),
        Longitude: z.number(),
      }),
      TimeZone: z
        .object({
          Name: z.string().optional(),
        })
        .optional(),
    }),
  )
  .default([]);

const currentConditionsSchema = z
  .array(
    z.object({
      LocalObservationDateTime: z.string(),
      WeatherText: z.string(),
      WeatherIcon: z.number(),
      HasPrecipitation: z.boolean().optional(),
      PrecipitationType: z.string().nullable().optional(),
      IsDayTime: z.boolean(),
      Temperature: z.object({
        Metric: z.object({ Value: z.number() }),
        Imperial: z.object({ Value: z.number() }),
      }),
      RealFeelTemperature: z.object({
        Metric: z.object({ Value: z.number() }),
        Imperial: z.object({ Value: z.number() }),
      }),
      RelativeHumidity: z.number(),
      Pressure: z.object({
        Metric: z.object({ Value: z.number() }).optional(),
      }),
      Wind: z.object({
        Speed: z.object({
          Metric: z.object({ Value: z.number() }),
          Imperial: z.object({ Value: z.number() }),
        }),
        Direction: z
          .object({
            Degrees: z.number().optional(),
          })
          .optional(),
      }),
      Sun: z
        .object({
          Rise: z.string().optional(),
          Set: z.string().optional(),
        })
        .optional(),
      MobileLink: z.string().optional(),
    }),
  )
  .min(1);

const forecastSchema = z.object({
  DailyForecasts: z
    .array(
      z.object({
        Date: z.string(),
        Temperature: z.object({
          Minimum: z.object({
            Value: z.number(),
            Unit: z.string(),
          }),
          Maximum: z.object({
            Value: z.number(),
            Unit: z.string(),
          }),
        }),
        Day: z.object({
          Icon: z.number(),
          IconPhrase: z.string(),
        }),
        Night: z.object({
          Icon: z.number(),
          IconPhrase: z.string(),
        }),
        Sun: z
          .object({
            Rise: z.string().optional(),
            Set: z.string().optional(),
          })
          .optional(),
      }),
    )
    .min(1),
});

const availability: ProviderAvailability = API_KEY
  ? { available: true }
  : {
      available: false,
      reason: "Set ACUWEATHER_API_KEY to enable this provider.",
    };

const fetchJson = async <T>(url: string, schema: z.ZodSchema<T>): Promise<T> => {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`AccuWeather responded with ${response.status}`);
  }

  const payload = await response.json();
  return schema.parse(payload);
};

const mapAccuWeatherIcon = (
  icon: number,
  isDayTime: boolean,
): { condition: WeatherCondition; description: string } => {
  if (icon === 1 || icon === 2) {
    return { condition: isDayTime ? "clear-day" : "clear-night", description: "Clear" };
  }
  if ([3, 4, 5].includes(icon)) {
    return { condition: "partly-cloudy", description: "Partly cloudy" };
  }
  if ([6, 7].includes(icon)) {
    return { condition: "cloudy", description: "Mostly cloudy" };
  }
  if (icon === 8 || icon === 11) {
    return { condition: "fog", description: "Foggy" };
  }
  if ([12, 13, 14, 18].includes(icon)) {
    return { condition: "rain", description: "Rain" };
  }
  if ([15, 16, 17].includes(icon)) {
    return { condition: "thunderstorm", description: "Thunderstorms" };
  }
  if ([19, 20, 21, 22, 23, 24, 31, 32].includes(icon)) {
    return { condition: "snow", description: "Snow" };
  }
  if ([25, 26].includes(icon)) {
    return { condition: "hail", description: "Sleet" };
  }
  if ([33, 34].includes(icon)) {
    return { condition: "clear-night", description: "Clear" };
  }
  if ([35, 36, 37, 38].includes(icon)) {
    return { condition: "partly-cloudy", description: "Partly cloudy" };
  }
  if ([39, 40, 41, 42].includes(icon)) {
    return { condition: "rain", description: "Showers" };
  }
  if ([43, 44].includes(icon)) {
    return { condition: "snow", description: "Snow" };
  }
  return { condition: "cloudy", description: "Overcast" };
};

const formatCitySummary = (entry: z.infer<typeof searchSchema>[number]): CitySummary => ({
  id: entry.Key,
  name: entry.LocalizedName,
  country: entry.Country?.LocalizedName ?? entry.Country?.ID ?? undefined,
  region: entry.AdministrativeArea?.LocalizedName,
  latitude: entry.GeoPosition.Latitude,
  longitude: entry.GeoPosition.Longitude,
  timezone: entry.TimeZone?.Name,
});

const openWeatherProvider: WeatherProvider = {
  id: "openweather",
  meta: {
    id: "openweather",
    name: "AccuWeather",
    description: "AccuWeather current conditions and 5 day forecast",
    docsUrl: "https://developer.accuweather.com/apis",
    requiresKey: true,
  },
  availability: () => availability,
  async fetchWeather({ query, units, city }: ProviderFetchParams): Promise<WeatherProviderResult> {
    if (!availability.available) {
      throw new Error("AccuWeather provider is not configured.");
    }

    let selectedCity = city;
    if (!selectedCity) {
      const results = await this.searchCities?.(query);
      selectedCity = results?.results[0];
    }

    if (!selectedCity) {
      throw new Error(`No locations found for "${query}"`);
    }

    const locationKey = selectedCity.id;
    const isMetric = units !== "imperial";

    const [currentConditions] = await fetchJson(
      `${API_BASE}/currentconditions/v1/${locationKey}?apikey=${API_KEY}&details=true`,
      currentConditionsSchema,
    );

    const forecast = await fetchJson(
      `${API_BASE}/forecasts/v1/daily/5day/${locationKey}?apikey=${API_KEY}&metric=${isMetric ? "true" : "false"}`,
      forecastSchema,
    );

    const { condition, description } = mapAccuWeatherIcon(
      currentConditions.WeatherIcon,
      currentConditions.IsDayTime,
    );

    const temperatureC = isMetric
      ? currentConditions.Temperature.Metric.Value
      : ((currentConditions.Temperature.Imperial.Value - 32) * 5) / 9;

    const feelsLikeC = isMetric
      ? currentConditions.RealFeelTemperature.Metric.Value
      : ((currentConditions.RealFeelTemperature.Imperial.Value - 32) * 5) / 9;

    const windSpeedKph = isMetric
      ? currentConditions.Wind.Speed.Metric.Value
      : mphToKph(currentConditions.Wind.Speed.Imperial.Value);

    const currentData = {
      temperatureC: round(temperatureC, 1),
      temperatureF: round(cToF(temperatureC), 1),
      feelsLikeC: round(feelsLikeC, 1),
      feelsLikeF: round(cToF(feelsLikeC), 1),
      humidity: currentConditions.RelativeHumidity,
      pressureHpa: currentConditions.Pressure?.Metric?.Value
        ? round(currentConditions.Pressure.Metric.Value, 1)
        : undefined,
      windSpeedKph: round(windSpeedKph, 1),
      windSpeedMph: round(kphToMph(windSpeedKph), 1),
      windDirection: currentConditions.Wind.Direction?.Degrees ?? 0,
      condition,
      description: currentConditions.WeatherText || description,
      iconCode: String(currentConditions.WeatherIcon),
      sunrise: currentConditions.Sun?.Rise ?? undefined,
      sunset: currentConditions.Sun?.Set ?? undefined,
    };

    const dailyForecast = forecast.DailyForecasts.slice(0, 5).map((day) => {
      const daytime = day.Day;
      const mapping = mapAccuWeatherIcon(daytime.Icon, true);

      const min =
        day.Temperature.Minimum.Unit === "C"
          ? day.Temperature.Minimum.Value
          : ((day.Temperature.Minimum.Value - 32) * 5) / 9;
      const max =
        day.Temperature.Maximum.Unit === "C"
          ? day.Temperature.Maximum.Value
          : ((day.Temperature.Maximum.Value - 32) * 5) / 9;

      return {
        date: day.Date,
        minTempC: round(min, 1),
        minTempF: round(cToF(min), 1),
        maxTempC: round(max, 1),
        maxTempF: round(cToF(max), 1),
        condition: mapping.condition,
        description: daytime.IconPhrase ?? mapping.description,
      };
    });

    const data = {
      location: {
        name: selectedCity.name,
        country: selectedCity.country,
        region: selectedCity.region,
        latitude: selectedCity.latitude,
        longitude: selectedCity.longitude,
        timezone: selectedCity.timezone ?? "UTC",
      },
      current: currentData,
      forecast: dailyForecast,
      provider: this.id,
      fetchedAt: new Date().toISOString(),
    };

    return {
      data,
      attribution: "Weather data from AccuWeather (https://www.accuweather.com)",
    } satisfies WeatherProviderResult;
  },
  async searchCities(query: string): Promise<CitySearchResult> {
    if (!availability.available) {
      return { query, results: [] };
    }

    const params = new URLSearchParams({
      apikey: API_KEY,
      q: query,
    });

    const results = await fetchJson(
      `${API_BASE}/locations/v1/cities/search?${params.toString()}`,
      searchSchema,
    );

    return {
      query,
      results: results.map(formatCitySummary),
    };
  },
};

export default openWeatherProvider;
