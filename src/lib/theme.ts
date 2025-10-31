import type { WeatherCondition } from "@/lib/weather/types";
import { clamp } from "@/lib/weather/utils";

export interface ThemePalette {
  gradientStart: string;
  gradientEnd: string;
  accent: string;
  text: string;
  cardBg: string;
  cardBorder: string;
  overlay: string;
}

interface ThemePreset {
  startHue: number;
  endHue: number;
  baseSaturation: number;
  baseLightness: number;
  accentHue: number;
  hueVariance: number;
  lightnessVariance: number;
}

const WEATHER_THEMES: Record<WeatherCondition, ThemePreset> = {
  "clear-day": {
    startHue: 40,
    endHue: 200,
    baseSaturation: 72,
    baseLightness: 70,
    accentHue: 30,
    hueVariance: 18,
    lightnessVariance: 8,
  },
  "clear-night": {
    startHue: 220,
    endHue: 260,
    baseSaturation: 65,
    baseLightness: 35,
    accentHue: 280,
    hueVariance: 10,
    lightnessVariance: 6,
  },
  "partly-cloudy": {
    startHue: 210,
    endHue: 240,
    baseSaturation: 60,
    baseLightness: 65,
    accentHue: 40,
    hueVariance: 14,
    lightnessVariance: 7,
  },
  cloudy: {
    startHue: 220,
    endHue: 250,
    baseSaturation: 40,
    baseLightness: 60,
    accentHue: 200,
    hueVariance: 10,
    lightnessVariance: 6,
  },
  rain: {
    startHue: 210,
    endHue: 235,
    baseSaturation: 68,
    baseLightness: 55,
    accentHue: 180,
    hueVariance: 20,
    lightnessVariance: 9,
  },
  thunderstorm: {
    startHue: 250,
    endHue: 280,
    baseSaturation: 70,
    baseLightness: 50,
    accentHue: 320,
    hueVariance: 14,
    lightnessVariance: 6,
  },
  snow: {
    startHue: 195,
    endHue: 215,
    baseSaturation: 55,
    baseLightness: 80,
    accentHue: 190,
    hueVariance: 16,
    lightnessVariance: 10,
  },
  fog: {
    startHue: 210,
    endHue: 230,
    baseSaturation: 35,
    baseLightness: 70,
    accentHue: 210,
    hueVariance: 8,
    lightnessVariance: 5,
  },
  wind: {
    startHue: 200,
    endHue: 220,
    baseSaturation: 58,
    baseLightness: 65,
    accentHue: 170,
    hueVariance: 12,
    lightnessVariance: 7,
  },
  hail: {
    startHue: 240,
    endHue: 260,
    baseSaturation: 65,
    baseLightness: 55,
    accentHue: 320,
    hueVariance: 12,
    lightnessVariance: 8,
  },
};

const HSL = (hue: number, saturation: number, lightness: number) =>
  `hsl(${Math.round(hue)} ${clamp(saturation, 8, 95)}% ${clamp(lightness, 5, 95)}%)`;

const normaliseTemperature = (temperatureC: number): number => {
  const min = -20;
  const max = 38;
  const clamped = clamp(temperatureC, min, max);
  return (clamped - min) / (max - min); // 0 -> cold, 1 -> hot
};

export const buildTheme = (
  condition: WeatherCondition,
  temperatureC: number,
): ThemePalette => {
  const preset = WEATHER_THEMES[condition] ?? WEATHER_THEMES.cloudy;

  const temperatureRatio = normaliseTemperature(temperatureC);
  const heatCentered = temperatureRatio * 2 - 1; // -1 cold, +1 hot

  const hueShift = heatCentered * preset.hueVariance;
  const lightnessShift = heatCentered * preset.lightnessVariance;
  const saturationAdjustment = clamp(heatCentered * 18, -12, 12);
  const saturation = clamp(preset.baseSaturation + saturationAdjustment, 20, 92);

  const gradientStart = HSL(
    preset.startHue + hueShift * 0.6,
    saturation + 5,
    preset.baseLightness + lightnessShift * 0.4,
  );
  const gradientEnd = HSL(
    preset.endHue + hueShift,
    saturation - 5,
    preset.baseLightness - 10 + lightnessShift * 0.6,
  );
  const accent = HSL(
    preset.accentHue + hueShift * 1.3,
    saturation + 10,
    preset.baseLightness - 15 + lightnessShift,
  );

  const isDark = preset.baseLightness < 55;

  return {
    gradientStart,
    gradientEnd,
    accent,
    text: isDark ? "hsl(210 80% 95%)" : "hsl(220 30% 10%)",
    cardBg: isDark ? "hsl(220 30% 16% / 0.7)" : "hsl(0 0% 100% / 0.7)",
    cardBorder: isDark ? "hsl(220 30% 40% / 0.4)" : "hsl(210 30% 70% / 0.4)",
    overlay: isDark ? "hsl(220 40% 20% / 0.8)" : "hsl(210 30% 95% / 0.9)",
  };
};

export const applyThemeToDocument = (
  palette: ThemePalette,
  condition: WeatherCondition,
) => {
  if (typeof document === "undefined") return;

  const root = document.documentElement;
  root.style.setProperty("--theme-gradient-start", palette.gradientStart);
  root.style.setProperty("--theme-gradient-end", palette.gradientEnd);
  root.style.setProperty("--theme-accent", palette.accent);
  root.style.setProperty("--theme-text", palette.text);
  root.style.setProperty("--theme-card", palette.cardBg);
  root.style.setProperty("--theme-card-border", palette.cardBorder);
  root.style.setProperty("--theme-overlay", palette.overlay);
  root.dataset.weatherTheme = condition;
};
