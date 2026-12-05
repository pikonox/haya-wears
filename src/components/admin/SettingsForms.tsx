"use client";

import { useState } from "react";
import { changePassword } from "@/lib/admin/actions/auth";
import { saveSeo, saveStore, saveTheme } from "@/lib/admin/actions/content";
import { DEFAULT_SETTINGS, type SeoSettings, type StoreSettings, type ThemeSettings } from "@/lib/settings-schema";
import { ImageUploader } from "./ImageUploader";
import { Payload, SaveBar, TextAreaField, TextField, Toggle, useAdminForm } from "./form";
import { Card } from "./ui";

/* ------------------------------------- Store ------------------------------------ */

export function StoreForm({ initial }: { initial: StoreSettings }) {
  const { values, set, state, formAction, pending, err } = useAdminForm(saveStore, initial);
  return (
    <form action={formAction}>
      <Payload value={values} />
      <Card title="Store details" description="Name, contact details and social links shown across the store.">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Store name" value={values.name} onChange={(v) => set("name", v)} error={err("name")} required />
            <TextField label="Tagline" value={values.tagline} onChange={(v) => set("tagline", v)} error={err("tagline")} />
          </div>
          <ImageUploader
            label="Logo (optional)"
            value={values.logo ? [values.logo] : []}
            onChange={(urls) => set("logo", urls[0] ?? "")}
            error={err("logo")}
            hint="A wide PNG with a transparent background works best. Without a logo the store name is shown as text."
          />
          <TextAreaField
            label="About the store, in one or two sentences"
            value={values.description}
            onChange={(v) => set("description", v)}
            rows={3}
            countMax={200}
            error={err("description")}
            hint="Shown in the footer."
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Phone" type="tel" value={values.phone} onChange={(v) => set("phone", v)} error={err("phone")} placeholder="0300 1234567" />
            <TextField
              label="WhatsApp number"
              type="tel"
              value={values.whatsapp}
              onChange={(v) => set("whatsapp", v)}
              error={err("whatsapp")}
              placeholder="923001234567"
              hint="With country code, no plus sign. Customers message this number."
            />
            <TextField label="Email" type="email" value={values.email} onChange={(v) => set("email", v)} error={err("email")} />
            <TextField label="City" value={values.city} onChange={(v) => set("city", v)} error={err("city")} />
          </div>
          <TextField label="Address" value={values.address} onChange={(v) => set("address", v)} error={err("address")} />
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField label="Instagram link" type="url" value={values.instagram} onChange={(v) => set("instagram", v)} error={err("instagram")} placeholder="https://instagram.com/…" />
            <TextField label="Facebook link" type="url" value={values.facebook} onChange={(v) => set("facebook", v)} error={err("facebook")} placeholder="https://facebook.com/…" />
            <TextField label="TikTok link" type="url" value={values.tiktok} onChange={(v) => set("tiktok", v)} error={err("tiktok")} placeholder="https://tiktok.com/@…" />
          </div>
          <TextField
            className="max-w-xs"
            label="Order number prefix"
            value={values.orderPrefix}
            onChange={(v) => set("orderPrefix", v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
            error={err("orderPrefix")}
            hint={`New orders are numbered like ${values.orderPrefix || "HW"}-10231.`}
          />
        </div>
      </Card>
      <SaveBar label="Save store details" pending={pending} state={state} />
    </form>
  );
}

/* ------------------------------------- Theme ------------------------------------ */

const THEME_FIELDS: { key: keyof ThemeSettings; label: string; hint: string }[] = [
  { key: "rose", label: "Main colour", hint: "Buttons, links and highlights." },
  { key: "roseDeep", label: "Main colour, pressed", hint: "Buttons when hovered or pressed." },
  { key: "ink", label: "Dark colour", hint: "Text, the hero and the footer." },
  { key: "milk", label: "Page background", hint: "Behind everything." },
  { key: "blush", label: "Soft tint", hint: "Quiet panels and tags." },
  { key: "gold", label: "Accent", hint: "Stars and thin details." },
];

const HEX = /^#[0-9a-fA-F]{6}$/;

export function ThemeForm({ initial }: { initial: ThemeSettings }) {
  const { values, set, setValues, state, formAction, pending, err } = useAdminForm(saveTheme, initial);
  const safe = (key: keyof ThemeSettings) => (HEX.test(values[key]) ? values[key] : DEFAULT_SETTINGS.theme[key]);
  const isDefault = THEME_FIELDS.every((f) => values[f.key].toLowerCase() === DEFAULT_SETTINGS.theme[f.key].toLowerCase());

  return (
    <form action={formAction}>
      <Payload value={values} />
      <Card title="Colours" description="The store's colour palette. The preview updates as you pick.">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <ul className="grid gap-4 sm:grid-cols-2">
            {THEME_FIELDS.map((f) => (
              <li key={f.key}>
                <label htmlFor={`theme-${f.key}`} className="label">
                  {f.label}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label={`${f.label} picker`}
                    value={safe(f.key)}
                    onChange={(e) => set(f.key, e.target.value)}
                    className="h-12 w-14 shrink-0 cursor-pointer rounded-xl border border-line bg-card p-1"
                  />
                  <input
                    id={`theme-${f.key}`}
                    value={values[f.key]}
                    onChange={(e) => set(f.key, e.target.value.trim())}
                    spellCheck={false}
                    maxLength={7}
                    aria-invalid={err(f.key) ? true : undefined}
                    className={`field font-mono ${err(f.key) ? "border-red-400" : ""}`}
                  />
                </div>
                <p className={`mt-1 text-sm ${err(f.key) ? "text-red-300" : "text-ink-mute"}`}>{err(f.key) ?? f.hint}</p>
              </li>
            ))}
          </ul>

          <div aria-label="Preview" className="overflow-hidden rounded-2xl border border-line text-[0.95rem]" style={{ background: safe("milk"), color: safe("ink") }}>
            <div className="px-4 py-5" style={{ background: safe("ink"), color: "#fff" }}>
              <p className="font-display text-2xl italic leading-tight">Soft against skin</p>
              <span className="mt-3 inline-block rounded-full px-4 py-2 text-sm font-medium text-white" style={{ background: safe("rose") }}>
                Shop new arrivals
              </span>
            </div>
            <div className="space-y-3 px-4 py-4">
              <p>
                <span style={{ color: safe("gold") }}>★★★★★</span> Loved in Karachi
              </p>
              <p className="rounded-xl px-3 py-2" style={{ background: safe("blush") }}>
                Plain box, no brand name outside
              </p>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full px-4 py-2 text-sm font-medium text-white" style={{ background: safe("rose") }}>
                  Add to bag
                </span>
                <span className="rounded-full px-4 py-2 text-sm font-medium text-white" style={{ background: safe("roseDeep") }}>
                  Pressed
                </span>
              </div>
            </div>
          </div>
        </div>
      </Card>
      <SaveBar label="Save colours" pending={pending} state={state}>
        <button type="button" disabled={isDefault} onClick={() => setValues({ ...DEFAULT_SETTINGS.theme })} className="btn btn-line">
          Reset to defaults
        </button>
      </SaveBar>
    </form>
  );
}

/* -------------------------------------- SEO ------------------------------------- */

export function SeoForm({ initial }: { initial: SeoSettings }) {
  const { values, set, state, formAction, pending, err } = useAdminForm(saveSeo, initial);
  return (
    <form action={formAction}>
      <Payload value={values} />
      <Card title="Google and social sharing" description="How the store appears in search results and when a link is shared.">
        <div className="space-y-4">
          <Toggle
            label="Allow search engines to list the store"
            hint="Switch off while you are still setting up. Switch on when you are ready for customers."
            checked={values.indexable}
            onChange={(v) => set("indexable", v)}
          />
          {!values.indexable && (
            <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-amber-200">Google is being told not to list the store. Nobody will find it through search until this is switched on.</p>
          )}
          <TextField
            label="Homepage title"
            value={values.defaultTitle}
            onChange={(v) => set("defaultTitle", v)}
            countMax={60}
            error={err("defaultTitle")}
            hint="The blue headline in Google. Lead with what you sell and “Pakistan”."
          />
          <TextAreaField
            label="Homepage description"
            value={values.defaultDescription}
            onChange={(v) => set("defaultDescription", v)}
            rows={3}
            countMax={160}
            error={err("defaultDescription")}
            hint="The grey text under the headline. Mention cash on delivery and discreet packaging."
          />
          <div aria-label="Search result preview" className="admin-paper rounded-xl border border-line bg-[#fff] p-4">
            <p className="text-sm text-ink-mute">Preview</p>
            <p className="mt-1 truncate text-lg text-[#1a0dab]">{values.defaultTitle || "Homepage title"}</p>
            <p className="line-clamp-2 text-sm text-[#4d5156]">{values.defaultDescription || "Homepage description"}</p>
          </div>
          <TextField
            label="Title pattern for other pages"
            value={values.titleTemplate}
            onChange={(v) => set("titleTemplate", v)}
            error={err("titleTemplate")}
            hint="%s is replaced by the page name, for example “Bras | Haya Wears”."
          />
          <TextAreaField label="Keywords" value={values.keywords} onChange={(v) => set("keywords", v)} rows={2} error={err("keywords")} hint="Comma separated. Google mostly ignores these; a few is enough." />
          <ImageUploader
            label="Sharing image (optional)"
            value={values.ogImage ? [values.ogImage] : []}
            onChange={(urls) => set("ogImage", urls[0] ?? "")}
            error={err("ogImage")}
            hint="Shown when the store link is shared on WhatsApp or Facebook. 1200 × 630 works best."
          />
        </div>

        <h3 className="mb-1 mt-8 text-base font-semibold">Tracking and verification</h3>
        <p className="mb-4 text-sm text-ink-soft">Paste only the ID or code, not the whole script. Leave a box empty to switch that tool off.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Google Search Console code"
            value={values.googleVerification}
            onChange={(v) => set("googleVerification", v.trim())}
            error={err("googleVerification")}
            hint="From Search Console, “HTML tag” method: the text inside content=“…”."
          />
          <TextField label="Google Analytics (GA4) ID" value={values.ga4Id} onChange={(v) => set("ga4Id", v.trim())} error={err("ga4Id")} placeholder="G-XXXXXXXXXX" />
          <TextField label="Meta (Facebook) Pixel ID" value={values.metaPixelId} onChange={(v) => set("metaPixelId", v.trim())} error={err("metaPixelId")} inputMode="numeric" />
          <TextField label="TikTok Pixel ID" value={values.tiktokPixelId} onChange={(v) => set("tiktokPixelId", v.trim())} error={err("tiktokPixelId")} />
        </div>
      </Card>
      <SaveBar label="Save search settings" pending={pending} state={state} />
    </form>
  );
}

/* ------------------------------------ Password ---------------------------------- */

export function PasswordForm({ email }: { email: string }) {
  const { values, set, setValues, state, formAction, pending, err } = useAdminForm(changePassword, { current: "", next: "", confirm: "" });
  // Empty the boxes once after each successful change.
  const [clearedAt, setClearedAt] = useState(0);
  if (state.ok && state.at && state.at !== clearedAt) {
    setClearedAt(state.at);
    setValues({ current: "", next: "", confirm: "" });
  }

  return (
    <form action={formAction}>
      <Payload value={values} />
      <Card title="Admin password" description={`You are signed in as ${email}.`}>
        <div className="grid max-w-xl gap-4">
          <TextField label="Current password" type="password" autoComplete="current-password" value={values.current} onChange={(v) => set("current", v)} error={err("current")} />
          <TextField label="New password" type="password" autoComplete="new-password" value={values.next} onChange={(v) => set("next", v)} error={err("next")} hint="At least 10 characters." />
          <TextField label="New password again" type="password" autoComplete="new-password" value={values.confirm} onChange={(v) => set("confirm", v)} error={err("confirm")} />
        </div>
      </Card>
      <SaveBar label="Change password" pending={pending} state={state} />
    </form>
  );
}
