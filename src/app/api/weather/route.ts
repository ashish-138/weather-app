import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { fetchWeather } from "@/lib/weather/service";
import {
  type CitySummary,
  type WeatherApiResponse,
  type WeatherProviderId,
  type TemperatureUnit,
} from "@/lib/weather/types";
import { getWeatherProvider } from "@/lib/weather/providers";

const querySchema = z.object({
  q: z.string().min(1, "Please provide a city"),
  provider: z
    .enum(["open-meteo", "openweather"] satisfies WeatherProviderId[])
    .default("open-meteo"),
  units: z.enum(["metric", "imperial"] satisfies TemperatureUnit[]).default("metric"),
  cityId: z.string().optional(),
  cityName: z.string().optional(),
  cityCountry: z.string().optional(),
  cityRegion: z.string().optional(),
  cityLat: z.string().optional(),
  cityLon: z.string().optional(),
  cityTimezone: z.string().optional(),
});

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const parsed = querySchema.safeParse({
    q: url.searchParams.get("q") ?? "",
    provider: (url.searchParams.get("provider") ?? "open-meteo") as WeatherProviderId,
    units: (url.searchParams.get("units") ?? "metric") as TemperatureUnit,
    cityId: url.searchParams.get("cityId") ?? undefined,
    cityName: url.searchParams.get("cityName") ?? undefined,
    cityCountry: url.searchParams.get("cityCountry") ?? undefined,
    cityRegion: url.searchParams.get("cityRegion") ?? undefined,
    cityLat: url.searchParams.get("cityLat") ?? undefined,
    cityLon: url.searchParams.get("cityLon") ?? undefined,
    cityTimezone: url.searchParams.get("cityTimezone") ?? undefined,
  });

  if (!parsed.success) {
    const [issue] = parsed.error.issues;
    return NextResponse.json<WeatherApiResponse>(
      {
        error: issue?.message ?? "Invalid request",
        status: 400,
      },
      { status: 400 },
    );
  }

  const {
    q,
    provider,
    units,
    cityId,
    cityName,
    cityCountry,
    cityRegion,
    cityLat,
    cityLon,
    cityTimezone,
  } = parsed.data;

  let selectedCity;
  if (cityName && cityLat && cityLon) {
    const latitude = Number(cityLat);
    const longitude = Number(cityLon);
    if (!Number.isNaN(latitude) && !Number.isNaN(longitude)) {
      selectedCity = {
        id: cityId ?? `${cityName}-${latitude}-${longitude}`,
        name: cityName,
        country: cityCountry ?? undefined,
        region: cityRegion ?? undefined,
        latitude,
        longitude,
        timezone: cityTimezone ?? undefined,
      } satisfies CitySummary;
    }
  }

  try {
    const result = await fetchWeather({
      providerId: provider,
      query: q,
      units,
      city: selectedCity,
    });
    const providerMeta = getWeatherProvider(provider).meta;
    return NextResponse.json<WeatherApiResponse>({
      weather: result.data,
      attribution: result.attribution,
      provider: providerMeta,
    });
  } catch (error) {
    console.error("Weather API error", error);
    const message =
      error instanceof Error ? error.message : "Failed to fetch weather data";

    return NextResponse.json<WeatherApiResponse>(
      {
        error: message,
        status: 502,
        provider,
      },
      { status: 502 },
    );
  }
}


