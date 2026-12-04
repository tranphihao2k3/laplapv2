import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { HomepageHeroSetting } from "@/lib/homepage-hero";

type SettingRow = {
  key: string | null;
  group_name: string | null;
  value: unknown;
};

const HERO_CACHE_TTL_MS = 60_000;
let heroCache: { data: HomepageHeroSetting; expiresAt: number } | null = null;

export async function GET() {
  try {
    if (heroCache && Date.now() < heroCache.expiresAt) {
      return NextResponse.json(heroCache.data, {
        headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300" },
      });
    }

    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("settings")
      .select("key,group_name,value")
      .eq("key", "homepage.hero")
      .single();

    if (error || !data) {
      return NextResponse.json({ template: 0 } as HomepageHeroSetting);
    }

    const row = data as SettingRow;
    let setting: HomepageHeroSetting | undefined;
    if (typeof row.value === "string") {
      try {
        setting = JSON.parse(row.value) as HomepageHeroSetting;
      } catch {
        setting = undefined;
      }
    } else if (typeof row.value === "object" && row.value !== null) {
      setting = row.value as HomepageHeroSetting;
    }

    const result = setting ?? ({ template: 0 } as HomepageHeroSetting);
    heroCache = { data: result, expiresAt: Date.now() + HERO_CACHE_TTL_MS };
    return NextResponse.json(result, {
      headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300" },
    });
  } catch {
    return NextResponse.json({ template: 0 } as HomepageHeroSetting);
  }
}
