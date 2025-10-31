import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { searchCities as searchProviderCities } from "@/lib/weather/service";
import { getWeatherProvider } from "@/lib/weather/providers";
import type { WeatherProviderId } from "@/lib/weather/types";

const querySchema = z.object({
  q: z.string().min(1, "Enter a city name"),
  provider: z.enum(["open-meteo", "openweather"] as const).default("open-meteo"),
});

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const parsed = querySchema.safeParse({
    q: url.searchParams.get("q") ?? "",
    provider: (url.searchParams.get("provider") ?? "open-meteo") as WeatherProviderId,
  });

  if (!parsed.success) {
    const [issue] = parsed.error.issues;
    return NextResponse.json(
      { error: issue?.message ?? "Invalid request", results: [] },
      { status: 400 },
    );
  }

  const { q, provider } = parsed.data;

  try {
    const result = await searchProviderCities(provider, q);

    if (result.results.length === 0 && provider !== "open-meteo") {
      const fallback = await searchProviderCities("open-meteo", q);
      return NextResponse.json({
        query: q,
        results: fallback.results,
        provider,
        fallbackProvider: getWeatherProvider("open-meteo").meta,
      });
    }

    return NextResponse.json({
      query: q,
      results: result.results,
      provider: getWeatherProvider(provider).meta,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to search for cities";
    return NextResponse.json(
      { query: q, results: [], error: message },
      { status: 500 },
    );
  }
}
