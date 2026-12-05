"use client";

import { useState } from "react";
import { saveCategory } from "@/lib/admin/actions/catalog";
import { slugify } from "@/lib/pk";
import { ImageUploader } from "./ImageUploader";
import { NumberField, Payload, SaveBar, SelectField, TextAreaField, TextField, Toggle, useAdminForm } from "./form";
import { Card } from "./ui";

export type CategoryValues = {
  id: number | null;
  name: string;
  slug: string;
  department: "women" | "men";
  description: string;
  image: string;
  sortOrder: string;
  isActive: boolean;
  seoTitle: string;
  seoDescription: string;
};

export function CategoryForm({ initial }: { initial: CategoryValues }) {
  const { values, set, state, formAction, pending, err } = useAdminForm(saveCategory, initial);
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.id));
  const slugPreview = slugify(values.slug || values.name) || "category-link";

  return (
    <form action={formAction} className="space-y-5">
      <Payload value={values} />
      <Card title="Category details">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Name"
              value={values.name}
              onChange={(v) => {
                set("name", v);
                if (!slugTouched) set("slug", slugify(v));
              }}
              error={err("name")}
              required
            />
            <SelectField
              label="Menu"
              value={values.department}
              onChange={(v) => set("department", v === "men" ? "men" : "women")}
              options={[
                { value: "women", label: "Women" },
                { value: "men", label: "Men" },
              ]}
              error={err("department")}
              hint="Which store menu lists this category."
            />
          </div>
          <TextField
            label="Link name"
            value={values.slug}
            onChange={(v) => {
              setSlugTouched(true);
              set("slug", v);
            }}
            error={err("slug")}
            hint={`The category opens at /category/${slugPreview}`}
          />
          <TextAreaField
            label="Description"
            value={values.description}
            onChange={(v) => set("description", v)}
            rows={3}
            error={err("description")}
            hint="Shown at the top of the category page."
          />
          <ImageUploader label="Category image" value={values.image ? [values.image] : []} onChange={(urls) => set("image", urls[0] ?? "")} error={err("image")} hint="Portrait works best." />
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField label="Position in menu" value={values.sortOrder} onChange={(v) => set("sortOrder", v)} error={err("sortOrder")} hint="Lower numbers come first." />
            <Toggle className="sm:pt-8" label="Visible in the store" hint="Hidden categories also hide their products." checked={values.isActive} onChange={(v) => set("isActive", v)} />
          </div>
        </div>
      </Card>

      <Card title="Search engine listing" description="Leave empty to use the category name and description.">
        <div className="space-y-4">
          <TextField label="Search title" value={values.seoTitle} onChange={(v) => set("seoTitle", v)} countMax={60} error={err("seoTitle")} />
          <TextAreaField label="Search description" value={values.seoDescription} onChange={(v) => set("seoDescription", v)} rows={3} countMax={160} error={err("seoDescription")} />
        </div>
      </Card>

      <SaveBar label={values.id ? "Save category" : "Create category"} pending={pending} state={state} />
    </form>
  );
}
