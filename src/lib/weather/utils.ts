import type { WeatherCondition } from "./types";

export const cToF = (value: number): number => (value * 9) / 5 + 32;

export const fToC = (value: number): number => ((value - 32) * 5) / 9;

export const kphToMph = (kph: number): number => kph * 0.621371;

export const mphToKph = (mph: number): number => mph / 0.621371;

export const round = (value: number, decimals = 1): number => {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
};

interface ConditionDescriptor {
  codes: number[];
  condition: WeatherCondition;
  description: string;
}

// Mapping based on WMO weather interpretation codes
const WEATHER_CODE_MAP: ConditionDescriptor[] = [
  { codes: [0], condition: "clear-day", description: "Clear sky" },
  { codes: [1], condition: "partly-cloudy", description: "Mainly clear" },
  { codes: [2], condition: "partly-cloudy", description: "Partly cloudy" },
  { codes: [3], condition: "cloudy", description: "Overcast" },
  { codes: [45, 48], condition: "fog", description: "Foggy" },
  { codes: [51, 53, 55, 56, 57], condition: "rain", description: "Drizzle" },
  { codes: [61, 63, 65, 66, 67], condition: "rain", description: "Rain" },
  { codes: [71, 73, 75, 77], condition: "snow", description: "Snow" },
  { codes: [80, 81, 82], condition: "rain", description: "Rain showers" },
  { codes: [85, 86], condition: "snow", description: "Snow showers" },
  { codes: [95], condition: "thunderstorm", description: "Thunderstorm" },
  {
    codes: [96, 99],
    condition: "thunderstorm",
    description: "Thunderstorm with hail",
  },
];

export const interpretWeatherCode = (code: number): ConditionDescriptor => {
  const found = WEATHER_CODE_MAP.find((entry) => entry.codes.includes(code));
  return (
    found ?? {
      codes: [code],
      condition: "cloudy",
      description: "Unclassified weather",
    }
  );
};

export const mapOpenWeatherCode = (
  id: number,
  iconCode?: string,
): ConditionDescriptor => {
  const isNight = iconCode?.includes("n") ?? false;

  if (id >= 200 && id < 300) {
    return { codes: [id], condition: "thunderstorm", description: "Thunderstorm" };
  }
  if (id >= 300 && id < 600) {
    return { codes: [id], condition: "rain", description: "Drizzle" };
  }
  if (id >= 500 && id < 600) {
    return { codes: [id], condition: "rain", description: "Rain" };
  }
  if (id >= 600 && id < 700) {
    return { codes: [id], condition: "snow", description: "Snow" };
  }
  if (id >= 700 && id < 800) {
    return { codes: [id], condition: "fog", description: "Hazy" };
  }
  if (id === 800) {
    return {
      codes: [id],
      condition: isNight ? "clear-night" : "clear-day",
      description: "Clear sky",
    };
  }
  if (id === 801) {
    return {
      codes: [id],
      condition: "partly-cloudy",
      description: "Few clouds",
    };
  }
  if (id === 802) {
    return {
      codes: [id],
      condition: "partly-cloudy",
      description: "Scattered clouds",
    };
  }
  if (id === 803 || id === 804) {
    return { codes: [id], condition: "cloudy", description: "Overcast" };
  }

  return {
    codes: [id],
    condition: "cloudy",
    description: "Unclassified weather",
  };
};

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

export const toISODate = (value: string | number | Date): string => {
  const date = value instanceof Date ? value : new Date(value);
  return date.toISOString();
};
