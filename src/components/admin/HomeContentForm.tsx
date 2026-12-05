"use client";

import { saveHome } from "@/lib/admin/actions/content";
import type { HomeSettings } from "@/lib/settings-schema";
import { ImageUploader } from "./ImageUploader";
import { RepeatableList } from "./RepeatableList";
import { Payload, SaveBar, SelectField, TextAreaField, TextField, Toggle, useAdminForm } from "./form";
import { Card } from "./ui";

export function HomeContentForm({ initial }: { initial: HomeSettings }) {
  const { values, set, state, formAction, pending, err } = useAdminForm(saveHome, initial);
  const hero = values.hero;
  const setHero = <K extends keyof HomeSettings["hero"]>(key: K, value: HomeSettings["hero"][K]) => set("hero", { ...hero, [key]: value });

  /** First error under a list, e.g. "faqs.2.q". */
  const listError = (prefix: string) => {
    const key = Object.keys(state.errors ?? {}).find((k) => k === prefix || k.startsWith(`${prefix}.`));
    if (!key) return undefined;
    const row = Number(key.split(".")[1]);
    return Number.isInteger(row) ? `Row ${row + 1}: ${state.errors?.[key]}` : state.errors?.[key];
  };

  return (
    <form action={formAction} className="space-y-5">
      <Payload value={values} />

      <Card title="Announcement bar" description="The thin strip at the very top of every page.">
        <div className="space-y-4">
          <Toggle label="Show the announcement bar" checked={values.announcementOn} onChange={(v) => set("announcementOn", v)} />
          <TextField label="Message" value={values.announcement} onChange={(v) => set("announcement", v)} countMax={90} error={err("announcement")} />
        </div>
      </Card>

      <Card title="Hero" description="The first thing visitors see.">
        <div className="space-y-4">
          <TextAreaField label="Headline" value={hero.headline} onChange={(v) => setHero("headline", v)} rows={2} countMax={60} error={err("hero.headline")} />
          <TextAreaField label="Text under the headline" value={hero.subtext} onChange={(v) => setHero("subtext", v)} rows={3} countMax={180} error={err("hero.subtext")} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Main button text" value={hero.ctaLabel} onChange={(v) => setHero("ctaLabel", v)} error={err("hero.ctaLabel")} />
            <TextField label="Main button link" value={hero.ctaHref} onChange={(v) => setHero("ctaHref", v)} error={err("hero.ctaHref")} placeholder="/shop" />
            <TextField label="Second button text" value={hero.secondaryLabel} onChange={(v) => setHero("secondaryLabel", v)} error={err("hero.secondaryLabel")} hint="Leave empty to hide the second button." />
            <TextField label="Second button link" value={hero.secondaryHref} onChange={(v) => setHero("secondaryHref", v)} error={err("hero.secondaryHref")} placeholder="/size-guide" />
          </div>
          <Toggle
            label="Show the moving 3D silk"
            hint="Switch off to show the photo below, or a still background if there is no photo."
            checked={hero.show3d}
            onChange={(v) => setHero("show3d", v)}
          />
          <ImageUploader
            label="Hero photo (optional)"
            value={hero.image ? [hero.image] : []}
            onChange={(urls) => setHero("image", urls[0] ?? "")}
            error={err("hero.image")}
            hint="Used when the 3D silk is switched off, and on devices that cannot show it."
          />
        </div>
      </Card>

      <Card title="Moving ribbon" description="Short reassurances that scroll across the page under the hero.">
        {listError("ribbon") && <p className="mb-3 text-sm text-red-300">{listError("ribbon")}</p>}
        <RepeatableList<string>
          items={values.ribbon}
          onChange={(items) => set("ribbon", items)}
          blank={() => ""}
          addLabel="Add line"
          itemLabel="line"
          max={10}
          render={(item, update, i) => (
            <input aria-label={`Ribbon line ${i + 1}`} value={item} onChange={(e) => update(e.target.value)} className="field" placeholder="Cash on delivery in every city" />
          )}
        />
      </Card>

      <Card title="Three promises" description="The reasons to trust the store: packaging, payment, exchange.">
        {listError("promises") && <p className="mb-3 text-sm text-red-300">{listError("promises")}</p>}
        <RepeatableList
          items={values.promises}
          onChange={(items) => set("promises", items)}
          blank={() => ({ title: "", text: "" })}
          addLabel="Add promise"
          itemLabel="promise"
          max={6}
          render={(item, update, i) => (
            <div className="space-y-2">
              <input aria-label={`Promise ${i + 1} title`} value={item.title} onChange={(e) => update({ title: e.target.value })} className="field font-medium" placeholder="Title" />
              <textarea aria-label={`Promise ${i + 1} text`} value={item.text} onChange={(e) => update({ text: e.target.value })} rows={2} className="field resize-y" placeholder="One or two sentences" />
            </div>
          )}
        />
      </Card>

      <Card title="Product sections" description="Headings above the product rows. Which products appear is set with the Featured and New switches on each product.">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Featured row heading" value={values.featuredTitle} onChange={(v) => set("featuredTitle", v)} error={err("featuredTitle")} />
          <TextField label="Featured row text" value={values.featuredText} onChange={(v) => set("featuredText", v)} error={err("featuredText")} />
          <TextField label="New arrivals heading" value={values.newTitle} onChange={(v) => set("newTitle", v)} error={err("newTitle")} />
          <TextField label="New arrivals text" value={values.newText} onChange={(v) => set("newText", v)} error={err("newText")} />
        </div>
      </Card>

      <Card title="Discreet parcel section" description="Shows customers what the courier and their family will see.">
        <div className="space-y-4">
          <TextField label="Heading" value={values.parcelTitle} onChange={(v) => set("parcelTitle", v)} error={err("parcelTitle")} />
          <TextAreaField label="Text" value={values.parcelText} onChange={(v) => set("parcelText", v)} rows={3} error={err("parcelText")} />
          <TextField
            label="Sender name printed on parcels"
            value={values.parcelSender}
            onChange={(v) => set("parcelSender", v)}
            error={err("parcelSender")}
            hint="Use a neutral trading name. It also prints on packing slips."
          />
        </div>
      </Card>

      <Card title="Editorial block" description="A wide feature with a photo, used for the size guide by default.">
        <div className="space-y-4">
          <TextField label="Heading" value={values.editorialTitle} onChange={(v) => set("editorialTitle", v)} error={err("editorialTitle")} />
          <TextAreaField label="Text" value={values.editorialText} onChange={(v) => set("editorialText", v)} rows={3} error={err("editorialText")} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Button text" value={values.editorialCtaLabel} onChange={(v) => set("editorialCtaLabel", v)} error={err("editorialCtaLabel")} />
            <TextField label="Button link" value={values.editorialCtaHref} onChange={(v) => set("editorialCtaHref", v)} error={err("editorialCtaHref")} />
          </div>
          <ImageUploader label="Photo (optional)" value={values.editorialImage ? [values.editorialImage] : []} onChange={(urls) => set("editorialImage", urls[0] ?? "")} error={err("editorialImage")} />
        </div>
      </Card>

      <Card title="Customer quotes" description="Use real feedback from your customers, with their permission.">
        {listError("testimonials") && <p className="mb-3 text-sm text-red-300">{listError("testimonials")}</p>}
        <RepeatableList
          items={values.testimonials}
          onChange={(items) => set("testimonials", items)}
          blank={() => ({ name: "", city: "", text: "", rating: 5 })}
          addLabel="Add quote"
          itemLabel="quote"
          max={12}
          emptyText="No quotes yet. The section stays hidden until you add one."
          render={(item, update, i) => (
            <div className="space-y-2">
              <div className="grid gap-2 sm:grid-cols-[1fr_1fr_8rem]">
                <input aria-label={`Quote ${i + 1} name`} value={item.name} onChange={(e) => update({ name: e.target.value })} className="field" placeholder="First name" />
                <input aria-label={`Quote ${i + 1} city`} value={item.city} onChange={(e) => update({ city: e.target.value })} className="field" placeholder="City" />
                <SelectField
                  label="Stars"
                  className="[&_.label]:sr-only"
                  value={String(item.rating)}
                  onChange={(v) => update({ rating: Number(v) })}
                  options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} ${n === 1 ? "star" : "stars"}` }))}
                />
              </div>
              <textarea aria-label={`Quote ${i + 1} text`} value={item.text} onChange={(e) => update({ text: e.target.value })} rows={2} className="field resize-y" placeholder="What they said" />
            </div>
          )}
        />
      </Card>

      <Card title="Questions and answers" description="Shown on the homepage. Google can also show these under your search result.">
        {listError("faqs") && <p className="mb-3 text-sm text-red-300">{listError("faqs")}</p>}
        <RepeatableList
          items={values.faqs}
          onChange={(items) => set("faqs", items)}
          blank={() => ({ q: "", a: "" })}
          addLabel="Add question"
          itemLabel="question"
          max={20}
          emptyText="No questions yet. The section stays hidden until you add one."
          render={(item, update, i) => (
            <div className="space-y-2">
              <input aria-label={`Question ${i + 1}`} value={item.q} onChange={(e) => update({ q: e.target.value })} className="field font-medium" placeholder="Question" />
              <textarea aria-label={`Answer ${i + 1}`} value={item.a} onChange={(e) => update({ a: e.target.value })} rows={3} className="field resize-y" placeholder="Answer" />
            </div>
          )}
        />
      </Card>

      <SaveBar label="Save homepage" pending={pending} state={state}>
        <a href="/" target="_blank" rel="noreferrer" className="btn btn-line">
          Open store
        </a>
      </SaveBar>
    </form>
  );
}
