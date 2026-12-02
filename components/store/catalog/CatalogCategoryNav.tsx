import Link from "next/link";
import { buildCatalogUrl } from "@/lib/catalog/url";
import { cn } from "@/lib/utils/cn";
import type { CatalogCategory, CatalogSearchParams } from "@/types/catalog";

type CatalogCategoryNavProps = {
  categories: CatalogCategory[];
  params: CatalogSearchParams;
};

export function CatalogCategoryNav({
  categories,
  params,
}: CatalogCategoryNavProps) {
  const activeCategory = params.category;

  return (
    <nav
      aria-label="Категории каталога"
      className="-mx-4 mt-6 overflow-x-auto border-y border-border/70 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
    >
      <ul className="flex min-w-max items-center gap-7 sm:gap-9">
        <li>
          <Link
            className={cn(
              "relative inline-flex min-h-12 items-center py-1 text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:min-h-14 sm:text-[0.9375rem]",
              !activeCategory
                ? "text-foreground after:absolute after:inset-x-0 after:-bottom-px after:h-px after:bg-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
            href={buildCatalogUrl({
              search: params.search,
              minPrice: params.minPrice,
              maxPrice: params.maxPrice,
              stock: params.stock,
              sort: params.sort,
            })}
          >
            Все
          </Link>
        </li>

        {categories.map((category) => {
          const isActive = activeCategory === category.slug;

          return (
            <li key={category.id}>
              <Link
                className={cn(
                  "relative inline-flex min-h-12 items-center py-1 text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:min-h-14 sm:text-[0.9375rem]",
                  isActive
                    ? "text-foreground after:absolute after:inset-x-0 after:-bottom-px after:h-px after:bg-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
                href={buildCatalogUrl({
                  search: params.search,
                  category: category.slug,
                  minPrice: params.minPrice,
                  maxPrice: params.maxPrice,
                  stock: params.stock,
                  sort: params.sort,
                })}
              >
                {category.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
