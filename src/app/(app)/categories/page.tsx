import type { Metadata } from "next";
import { CategoryManager } from "@/components/categories/category-manager";
import { PageHeader } from "@/components/ui";
import { categoryUsage, getSettings, listCategories } from "@/lib/data";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const [settings, categories, usage] = await Promise.all([
    getSettings(),
    listCategories({ includeArchived: true }),
    categoryUsage(),
  ]);

  return (
    <div>
      <PageHeader
        title="Categories"
        description="The kinds of work you log. Each has an hourly rate, and the invoice groups your hours by category."
      />
      <CategoryManager categories={categories} usage={Object.fromEntries(usage)} currency={settings.currency} />
    </div>
  );
}
