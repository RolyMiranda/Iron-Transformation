import assert from "node:assert/strict";
import test from "node:test";
import { portfolioProjectToShowroomProduct, showroomPortfolioProductId, withShowroomPortfolioProducts, showroomProductReferenceErrors } from "./showroomPortfolio.ts";

const project = {
  id: 42,
  title: "Modern Single Gate",
  titleEn: "Modern Single Gate",
  titleEs: "Portón individual moderno",
  slug: "modern-single-gate",
  type: "Gates",
  style: "Modern",
  material: "Steel",
  description: "Single-leaf gate installation.",
  descriptionEn: "Single-leaf gate installation.",
  descriptionEs: "Instalación de portón de una hoja.",
  galleryImages: ["/uploads/detail.jpg", "/uploads/installed.jpg"],
  showroomImageViews: [
    { imageUrl: "/uploads/detail.jpg", type: "details" as const },
    { imageUrl: "/uploads/installed.jpg", type: "installed" as const },
  ],
  showroomSceneId: "gate-collection",
  showroomHotspotId: "single-gates",
};

const scenes = [
  {
    id: "gate-collection",
    hotspots: [
      { id: "single-gates", label: "Explore Single Gates", category: "Gates" },
      { id: "double-gates", label: "Explore Double Gates", category: "Gates" },
    ],
  },
];

test("publication recognizes portfolio presentations and pin links without accepting missing products", () => {
  const products = withShowroomPortfolioProducts([{ id: -11, category: "Doors" }], [project], scenes);
  const active = new Set(products.map((product) => product.id));
  assert.equal(active.has(-11), true);
  assert.equal(active.has(showroomPortfolioProductId(project.id)), true);
  assert.equal(active.has(showroomPortfolioProductId(99999)), false);
  assert.equal(withShowroomPortfolioProducts([], [project], []).length, 0);
  const config = {
    productPresentations: [{ productId: showroomPortfolioProductId(project.id) }],
    scenes: [{ hotspots: [{ label: "Entry Doors", visible: true, productIds: [showroomPortfolioProductId(project.id)] }] }],
  };
  assert.deepEqual(showroomProductReferenceErrors(config, products), []);
  assert.equal(showroomProductReferenceErrors(config, []).length, 2);
  const reloaded = JSON.parse(JSON.stringify(config));
  assert.deepEqual(showroomProductReferenceErrors(reloaded, products), []);
});

test("maps portfolio work to its exact showroom pin and image roles", () => {
  const product = portfolioProjectToShowroomProduct(project, scenes);

  assert.ok(product);
  assert.equal(product.id, showroomPortfolioProductId(project.id));
  assert.equal(product.nameEs, "Portón individual moderno");
  assert.equal(product.category, "Gates");
  assert.equal(product.showroomSubcategory, "Single Gates");
  assert.equal(product.showroomPinId, "gate-collection:single-gates");
  assert.deepEqual(product.imageUrls, ["/uploads/installed.jpg", "/uploads/detail.jpg"]);
  assert.deepEqual(product.detailImageUrls, ["/uploads/detail.jpg"]);
  assert.equal(product.showroomHref, "/portfolio/modern-single-gate");
});

test("maps a single portfolio work item to multiple showroom pins", () => {
  const multiScenes = [
    ...scenes,
    {
      id: "lighting-collection",
      hotspots: [{ id: "entry-lighting", label: "Entry Lighting", category: "Lighting" }],
    },
  ];
  const product = portfolioProjectToShowroomProduct({
    ...project,
    showroomPinIds: [
      "gate-collection:single-gates",
      "lighting-collection:entry-lighting",
    ],
  }, multiScenes);

  assert.ok(product);
  assert.equal(product.showroomPinId, "gate-collection:single-gates");
  assert.deepEqual(product.showroomPinIds, [
    "gate-collection:single-gates",
    "lighting-collection:entry-lighting",
  ]);
  assert.equal(product.id, showroomPortfolioProductId(project.id));
});

test("does not expose a portfolio project when its selected pin no longer exists", () => {
  assert.equal(
    portfolioProjectToShowroomProduct({ ...project, showroomHotspotId: "removed-pin" }, scenes),
    null,
  );
  assert.equal(
    portfolioProjectToShowroomProduct({ ...project, showroomSceneId: null }, scenes),
    null,
  );
});
