export function slugify(value: string): string {
  const normalized = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return normalized || "item";
}

export function productPath(product: { slug?: string | null; name: string }): string {
  return `/catalog/${product.slug || slugify(product.name)}`;
}

export function projectPath(project: { slug?: string | null; title: string }): string {
  return `/portfolio/${project.slug || slugify(project.title)}`;
}