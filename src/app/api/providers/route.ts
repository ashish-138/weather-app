import { NextResponse } from "next/server";
import { providerOptions } from "@/lib/weather/service";

export async function GET() {
  return NextResponse.json({ providers: providerOptions() });
}
