import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import {
  DEFAULT_SETTINGS,
  mergeSettings,
  type AllSettings,
  type SettingsKey,
} from "./settings-schema";

async function readAll(): Promise<AllSettings> {
  const rows = await db().settings.find().toArray();
  const saved = new Map(rows.map((r) => [r._id, r.value]));
  const out = {} as Record<SettingsKey, unknown>;
  for (const key of Object.keys(DEFAULT_SETTINGS) as SettingsKey[]) {
    out[key] = mergeSettings(key, saved.get(key));
  }
  return out as AllSettings;
}

/** Cached for the storefront. Admin saves call updateTag("settings"). */
export async function getSettings(): Promise<AllSettings> {
  "use cache";
  cacheLife("max");
  cacheTag("settings");
  return readAll();
}

/** Always fresh; use in the admin panel and in order placement. */
export async function getSettingsFresh(): Promise<AllSettings> {
  return readAll();
}

export async function saveSettings<K extends SettingsKey>(key: K, value: AllSettings[K]): Promise<void> {
  await db().settings.updateOne({ _id: key }, { $set: { value, updatedAt: Date.now() } }, { upsert: true });
}
