import assert from "node:assert/strict";
import test from "node:test";
import type { ListShowroomProducts200Item } from "@workspace/api-client-react";
import type { ShowroomData } from "../pages/showroom/model";
import { searchServiceDesigns, serviceDesignCatalog } from "./serviceDesignCatalog";

const product = (id: number, category = "Gates", extra: Record<string, unknown> = {}) => ({
  id, name: `Design ${id}`, category, description: "English description", imageUrls: ["/images/design.jpg"],
  isActive: true, ...extra,
} as ListShowroomProducts200Item);

const showroom: ShowroomData = {
  title: "Showroom", description: "",
  scenes: [{ id: "main", title: "Main", imageUrl: "/scene.jpg", hotspots: [
    { id: "gates", label: "Gates", category: "Gates", productIds: [], x: 0, y: 0, visible: true },
    { id: "entry", label: "Entrance Doors", category: "Doors", productIds: [], x: 0, y: 0, visible: true },
    { id: "pedestrian", label: "Pedestrian Doors", category: "Doors", productIds: [], x: 0, y: 0, visible: true },
  ] }],
};

test("keeps every active design in feed order without a curated-page limit", () => {
  const source = Array.from({ length: 60 }, (_, index) => product(60 - index));
  const result = serviceDesignCatalog([...source, product(99, "Doors"), product(100, "Gates", { isActive: false })], showroom, "gates");
  assert.equal(result.length, 60);
  assert.equal(result[0].id, 60);
  assert.equal(result[59].id, 1);
});

test("applies approved multi-pin corrections instead of the old product family", () => {
  const state = { ...showroom, productPresentations: [
    { productId: 1, pinIds: ["main:entry", "main:gates"] },
    { productId: 2, pinIds: ["main:entry"] },
  ] };
  const products = [product(1, "Doors"), product(2, "Gates")];
  assert.deepEqual(serviceDesignCatalog(products, state, "gates").map((item) => item.id), [1]);
  assert.deepEqual(serviceDesignCatalog(products, state, "iron-doors").map((item) => item.id), [1, 2]);
});

test("keeps pedestrian-only doors out of the entrance-door collection", () => {
  const products = [
    product(1, "Doors", { showroomPinIds: ["main:pedestrian"] }),
    product(2, "Doors", { showroomPinIds: ["main:entry"] }),
  ];
  assert.deepEqual(serviceDesignCatalog(products, showroom, "iron-doors").map((item) => item.id), [2]);
});

test("uses bilingual showroom edits, English alt and replacement images", () => {
  const state = { ...showroom, productPresentations: [{
    productId: 1, nameI18n: { en: "Updated gate", es: "Portón actualizado" },
    descriptionI18n: { en: "Approved English description", es: "Descripción aprobada" },
    imageUrls: ["/updated.jpg"], style: "modern" as const,
  }] };
  const result = serviceDesignCatalog([product(1), product(1)], state, "gates", true);
  assert.equal(result.length, 1);
  assert.equal(result[0].name, "Portón actualizado");
  assert.equal(result[0].description, "Descripción aprobada");
  assert.equal(result[0].imageAltEn, "Approved English description");
  assert.deepEqual(result[0].imageUrls, ["/updated.jpg"]);
  assert.equal(searchServiceDesigns(result, "porton", "modern").length, 1);
  assert.equal(searchServiceDesigns(result, "unrelated", "").length, 0);
});

test("all service families use the same public feed without mixing unrelated designs", () => {
  const products = [product(1), product(2, "Fencing"), product(3, "Railings", { sourceType: "stair-railing" }), product(4, "Doors")];
  assert.deepEqual(serviceDesignCatalog(products, undefined, "fencing").map((item) => item.id), [2]);
  assert.deepEqual(serviceDesignCatalog(products, undefined, "railings").map((item) => item.id), [3]);
  assert.deepEqual(serviceDesignCatalog(products, undefined, "stairs").map((item) => item.id), [3]);
});

test("stairs includes every assigned stair pin but does not import balcony-only railings", () => {
  const state: ShowroomData = { ...showroom, scenes: [...showroom.scenes, {
    id: "stairs", title: "Stairs", imageUrl: "/stairs.jpg", hotspots: [
      { id: "straight", label: "Straight Stairs", category: "Railings", subcategory: "Straight Stairs", productIds: [], x: 0, y: 0, visible: true },
      { id: "custom", label: "Custom stair design", category: "Railings", subcategory: "Custom", productIds: [], x: 0, y: 0, visible: true },
    ],
  }], productPresentations: [
    { productId: 3, pinIds: ["stairs:custom"] },
    { productId: 4, pinIds: ["main:gates"] },
  ] };
  const products = [
    product(1, "Railings", { showroomPinIds: ["stairs:straight"] }),
    product(2, "Railings", { showroomPinIds: ["terrace:balcony"] }),
    product(3, "Railings"),
    product(4, "Railings", { sourceType: "stair-railing" }),
    product(5, "Railings", { sourceType: "stair-railing" }),
  ];
  assert.deepEqual(serviceDesignCatalog(products, state, "stairs").map((item) => item.id), [1, 3, 5]);
});
