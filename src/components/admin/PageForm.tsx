"use client";

import { useState } from "react";
import { savePage } from "@/lib/admin/actions/content";
import { slugify } from "@/lib/pk";
import { ImageUploader } from "./ImageUploader";
import { Payload, SaveBar, SelectField, TextAreaField, TextField, Toggle, useAdminForm } from "./form";
import { Card } from "./ui";

export type PageValues = {
  id: number | null;
  type: "page" | "post";
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  coverImage: string;
  isPublished: boolean;
  showInFooter: boolean;
  seoTitle: string;
  seoDescription: string;
  publishedOn: string;
};

export function PageForm({ initial }: { initial: PageValues }) {
  const { values, set, state, formAction, pending, err } = useAdminForm(savePage, initial);
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.id));
  const isPost = values.type === "post";
  const slugPreview = slugify(values.slug || values.title) || "link-name";
  const noun = isPost ? "post" : "page";

  return (
    <form action={formAction} className="space-y-5">
      <Payload value={values} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Card title="Content">
            <div className="space-y-4">
              <TextField
                label="Title"
                value={values.title}
                onChange={(v) => {
                  set("title", v);
                  if (!slugTouched) set("slug", slugify(v));
                }}
                error={err("title")}
                required
              />
              <TextField
                label="Link name"
                value={values.slug}
                onChange={(v) => {
                  setSlugTouched(true);
                  set("slug", v);
                }}
                error={err("slug")}
                hint={`Opens at ${isPost ? "/journal/" : "/"}${slugPreview}`}
              />
              <TextAreaField
                label="Short summary"
                value={values.excerpt}
                onChange={(v) => set("excerpt", v)}
                rows={2}
                countMax={160}
                error={err("excerpt")}
                hint={isPost ? "Shown on the journal list and in search results." : "Used in search results."}
              />
              <TextAreaField
                label="Body"
                value={values.body}
                onChange={(v) => set("body", v)}
                rows={20}
                mono
                error={err("body")}
                hint={
                  <>
                    Formatting: start a line with <code>##</code> for a heading, <code>-</code> for a bullet, wrap words in <code>**</code> for bold, and write links as{" "}
                    <code>[text](/size-guide)</code>. Leave a blank line between paragraphs.
                  </>
                }
              />
            </div>
          </Card>

          <Card title="Search engine listing" description="Leave empty to use the title and summary.">
            <div className="space-y-4">
              <TextField label="Search title" value={values.seoTitle} onChange={(v) => set("seoTitle", v)} countMax={60} error={err("seoTitle")} />
              <TextAreaField label="Search description" value={values.seoDescription} onChange={(v) => set("seoDescription", v)} rows={3} countMax={160} error={err("seoDescription")} />
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Publishing">
            <div className="space-y-4">
              <SelectField
                label="Type"
                value={values.type}
                onChange={(v) => {
                  const type = v === "post" ? "post" : "page";
                  set("type", type);
                  if (type === "post") set("showInFooter", false);
                }}
                options={[
                  { value: "page", label: "Page (about, policies, contact)" },
                  { value: "post", label: "Journal post (articles, guides)" },
                ]}
                error={err("type")}
              />
              <Toggle label="Published" hint={`Switch off to keep this ${noun} as a draft.`} checked={values.isPublished} onChange={(v) => set("isPublished", v)} />
              {!isPost && <Toggle label="Link in the footer" checked={values.showInFooter} onChange={(v) => set("showInFooter", v)} />}
              <TextField label="Date" type="date" value={values.publishedOn} onChange={(v) => set("publishedOn", v)} error={err("publishedOn")} hint={isPost ? "Shown on the post and used to order the journal." : undefined} required />
            </div>
          </Card>
          <Card title="Cover photo">
            <ImageUploader
              label={isPost ? "Cover photo" : "Cover photo (optional)"}
              value={values.coverImage ? [values.coverImage] : []}
              onChange={(urls) => set("coverImage", urls[0] ?? "")}
              error={err("coverImage")}
              hint="Also used when the link is shared on WhatsApp or Facebook."
            />
          </Card>
        </div>
      </div>

      <SaveBar label={values.id ? `Save ${noun}` : `Create ${noun}`} pending={pending} state={state} />
    </form>
  );
}
