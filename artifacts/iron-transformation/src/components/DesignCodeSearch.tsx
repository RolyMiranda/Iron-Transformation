import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { ArrowRight, Hash, Package } from "lucide-react";
import {
  getGetShowroomQueryKey, getListShowroomProductsQueryKey, useGetShowroom, useListShowroomProducts,
  type PortfolioProject, type Product,
} from "@workspace/api-client-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@workspace/iron-transformation-design-system/components/ui/form";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { matchingDesignCode, normalizeDesignCode } from "@/lib/designCodeSearch";
import { englishImageAlt } from "@/lib/englishImageAlt";
import { portfolioCoverImage } from "@/lib/portfolioImages";
import { quoteReferenceImageUrl } from "@/lib/quoteReferenceImages";
import { productPath, projectPath } from "@/lib/seoPaths";
import { showroomProductPath, type ShowroomData } from "@/pages/showroom/model";

type Props = {
  code: string;
  products: Product[];
  projects?: PortfolioProject[];
  otherSourcesLoading: boolean;
  otherSourcesFailed: boolean;
};

type Match = {
  code: string;
  name: string;
  description?: string | null;
  category: string;
  href: string;
  image?: string;
  alt: string;
};

export function DesignCodeSearch({ code, products, projects, otherSourcesLoading, otherSourcesFailed }: Props) {
  const { t, i18n } = useTranslation();
  const [, navigate] = useLocation();
  const spanish = i18n.language?.startsWith("es");
  const validCode = Boolean(normalizeDesignCode(code));
  const form = useForm({ defaultValues: { code } });
  const { reset } = form;
  useEffect(() => reset({ code }), [code, reset]);

  const catalog = useListShowroomProducts({
    query: { queryKey: getListShowroomProductsQueryKey(), enabled: validCode, staleTime: 30_000 },
  });
  const showroom = useGetShowroom({
    query: { queryKey: getGetShowroomQueryKey(), enabled: validCode, staleTime: 30_000, retry: false },
  });
  const presentationList = (showroom.data as ShowroomData | undefined)?.productPresentations;

  const matches = useMemo(() => {
    if (!validCode) return [];
    const found = new Map<string, Match>();
    const presentations = new Map(presentationList?.map((item) => [item.productId, item]));
    const projectsById = new Map(projects?.map((project) => [project.id, project]));
    const publicProductsById = new Map(products.map((product) => [product.id, product]));
    for (const product of catalog.data ?? []) {
      const publicProduct = publicProductsById.get(product.id);
      // Generic product detail pages use the public catalog/shop availability rules.
      if (product.id > 0 && !publicProduct) continue;
      const presentation = presentations.get(product.id);
      const source = product as typeof product & { nameEn?: string; nameEs?: string };
      const match = matchingDesignCode(code, {
        ...product,
        sku: publicProduct?.sku || product.sku,
        titles: [product.name, source.nameEn, source.nameEs, presentation?.nameI18n?.en, presentation?.nameI18n?.es],
      });
      if (!match) continue;
      const project = product.sourceType === "portfolio" && product.sourceId !== undefined
        ? projectsById.get(product.sourceId) : undefined;
      const href = project ? projectPath(project) : showroomProductPath(product);
      const descriptionEn = presentation?.descriptionI18n?.en || product.descriptionEn;
      found.set(href, {
        code: match,
        name: spanish
          ? presentation?.nameI18n?.es || source.nameEs || product.name
          : presentation?.nameI18n?.en || source.nameEn || product.name,
        description: (spanish ? presentation?.descriptionI18n?.es || product.descriptionEs : descriptionEn) || product.description,
        category: product.category,
        href,
        image: presentation?.imageUrls?.find(Boolean) || product.imageUrls?.find(Boolean),
        alt: englishImageAlt({ ...source, descriptionEn }),
      });
    }
    for (const product of products) {
      const match = matchingDesignCode(code, { ...product, titles: [product.name] });
      const href = productPath(product);
      if (!match || found.has(href)) continue;
      found.set(href, {
        code: match, href, name: product.name, category: product.category,
        description: (spanish ? product.descriptionEs : product.descriptionEn) || product.description,
        image: product.imageUrls?.find(Boolean), alt: englishImageAlt(product),
      });
    }
    for (const project of projects ?? []) {
      const match = matchingDesignCode(code, { titles: [project.title, project.titleEn, project.titleEs] });
      const href = projectPath(project);
      if (!match || found.has(href)) continue;
      found.set(href, {
        code: match, href, name: (spanish ? project.titleEs : project.titleEn) || project.title,
        category: project.type,
        description: (spanish ? project.descriptionEs : project.descriptionEn) || project.description,
        image: portfolioCoverImage(project), alt: englishImageAlt(project),
      });
    }
    return [...found.values()];
  }, [validCode, catalog.data, code, presentationList, products, projects, spanish]);

  const loading = catalog.isLoading || showroom.isLoading || otherSourcesLoading;
  const failed = catalog.isError || otherSourcesFailed;

  return (
    <section className="mt-5 border border-border bg-card p-5" aria-labelledby="design-code-search-title">
      <Form {...form}>
        <form
          role="search"
          aria-labelledby="design-code-search-title"
          onSubmit={form.handleSubmit(({ code: input }) => navigate(`/search?code=${encodeURIComponent(input.trim())}`))}
        >
          <FormField control={form.control} name="code" rules={{ validate: (value) => Boolean(normalizeDesignCode(value)) || t("designCodeSearch.invalid") }} render={({ field }) => (
            <FormItem>
              <FormLabel id="design-code-search-title" className="flex items-center gap-2 text-base font-semibold">
                <Hash className="h-4 w-4 text-primary" aria-hidden="true" /> {t("designCodeSearch.title")}
              </FormLabel>
              <p className="text-sm text-muted-foreground">{t("designCodeSearch.help")}</p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <FormControl>
                  <Input {...field} type="search" maxLength={100} autoComplete="off" spellCheck={false} autoCapitalize="characters" placeholder="Gate 0012001" className="min-h-11 min-w-0 rounded-none bg-background font-mono text-base" data-testid="input-design-code" />
                </FormControl>
                <Button type="submit" className="min-h-11 rounded-none" data-testid="button-search-design-code">
                  {t("designCodeSearch.submit")} <ArrowRight aria-hidden="true" />
                </Button>
              </div>
              <FormMessage />
            </FormItem>
          )} />
        </form>
      </Form>
      {code && (
        <div className="mt-5 border-t border-border pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="min-w-0 break-words text-sm font-medium" data-testid="status-design-code">
              {!validCode ? t("designCodeSearch.invalid")
                : matches.length ? t("designCodeSearch.found", { code })
                : loading ? t("designCodeSearch.loading")
                : failed ? t("designCodeSearch.unavailable")
                : t("designCodeSearch.empty", { code })}
            </p>
            <Button asChild variant="ghost" size="sm">
              <Link href="/search" data-testid="link-clear-design-code">{t("designCodeSearch.clear")}</Link>
            </Button>
          </div>
          {matches.length > 0 && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2" data-testid="grid-design-code-results">
              {matches.map((match) => {
                const image = match.image && quoteReferenceImageUrl(match.image);
                return (
                  <article key={match.href} className="flex min-w-0 flex-col border border-border bg-background" data-testid={`card-design-code-${match.code}`}>
                    {image
                      ? <img src={image} alt={match.alt} className="aspect-[4/3] w-full border-b border-border object-contain" width={800} height={600} loading="lazy" decoding="async" />
                      : <div className="flex aspect-[4/3] items-center justify-center border-b border-border bg-muted"><Package className="h-8 w-8 text-muted-foreground" aria-hidden="true" /></div>}
                    <div className="flex flex-1 flex-col gap-2 p-4">
                      <p className="break-words font-mono text-xs font-semibold text-muted-foreground">{match.code} · {match.category}</p>
                      <h2 className="font-sans text-base font-bold">{match.name}</h2>
                      {match.description && <p className="line-clamp-3 text-sm text-muted-foreground">{match.description}</p>}
                      <Button asChild variant="outline" className="mt-auto self-start rounded-none">
                        <Link href={match.href} aria-label={`${t("designCodeSearch.view")}: ${match.name}`} data-testid={`link-design-code-${match.code}`}>
                          {t("designCodeSearch.view")} <ArrowRight aria-hidden="true" />
                        </Link>
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
