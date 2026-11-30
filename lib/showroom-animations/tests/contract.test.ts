import assert from "node:assert/strict";
import { test } from "node:test";
import {
  FamilyAnimationSchema, animationPublicationErrors, createFamilyAnimation, families,
  productFamily, resolveFamilyAnimation, reviseFamilyAnimations,
} from "../src/index.ts";

const door = { id: -41, slug: "modern-steel-single", sourceType: "door", category: "Doors", isActive: true };
const confirmedDoor = () => ({
  ...createFamilyAnimation("door", "modern-door"),
  productId: door.id, productSlug: door.slug, enabled: true, compatibilityConfirmed: true,
});

test("all four families have distinct generators and valid disabled preparations", () => {
  const configs = families.map((family) => createFamilyAnimation(family, family));
  assert.equal(new Set(configs.map((c) => c.generator)).size, 4);
  for (const config of configs) {
    assert.equal(FamilyAnimationSchema.safeParse(config).success, true);
    assert.equal(config.productId, null);
    assert.equal(config.enabled, false);
    assert.equal(resolveFamilyAnimation([config], door), undefined);
  }
});

test("an empty catalog never produces an enabled public example", () => {
  assert.deepEqual(animationPublicationErrors(families.map((family) => createFamilyAnimation(family, family)), []), []);
  assert.equal(animationPublicationErrors([confirmedDoor()], []).length, 1);
});

test("binding requires exact active product ID, slug and family", () => {
  const config = confirmedDoor();
  assert.equal(resolveFamilyAnimation([config], door)?.id, "modern-door");
  for (const changed of [
    { ...door, id: -31 }, { ...door, slug: "different-door" }, { ...door, isActive: false },
    { ...door, sourceType: "gate" }, { ...door, sourceType: "product" },
  ]) assert.equal(resolveFamilyAnimation([config], changed), undefined);
});

test("lighting only accepts real products explicitly classified as lighting", () => {
  assert.equal(productFamily({ id: 9, sourceType: "product", category: "Lighting" }), "lighting");
  assert.equal(productFamily({ id: 9, sourceType: "product", category: "Decorative" }), undefined);
  assert.equal(productFamily({ id: -13, sourceType: "stair-railing", category: "Railings" }), "railing");
  assert.equal(productFamily({ id: -14, sourceType: "fence", category: "Fencing" }), "fence");
});

test("railings, fences, and lights activate only against their own active, confirmed catalog designs", () => {
  const candidates = [
    { family: "railing" as const, product: { id: -31, slug: "straight-railing", sourceType: "stair-railing", category: "Railings", isActive: true } },
    { family: "fence" as const, product: { id: -42, slug: "flat-top-fence", sourceType: "fence", category: "Fencing", isActive: true } },
    { family: "lighting" as const, product: { id: 23, slug: "wall-light", sourceType: "product", category: "Lighting", isActive: true } },
  ];
  for (const { family, product } of candidates) {
    const config = {
      ...createFamilyAnimation(family, `${family}-catalog-design`),
      productId: product.id,
      productSlug: product.slug,
      compatibilityConfirmed: true,
      enabled: true,
    };
    assert.equal(animationPublicationErrors([config], []).length, 1, `${family}: empty catalog must block publication`);
    assert.equal(animationPublicationErrors([config], [{ ...product, sourceType: "door", category: "Doors" }]).length, 1, `${family}: wrong catalog family must be rejected`);
    assert.equal(animationPublicationErrors([config], [{ ...product, isActive: false }]).length, 1, `${family}: inactive designs must be rejected`);
    assert.equal(animationPublicationErrors([config], [product]).length, 0, `${family}: exact active design should pass`);
    assert.equal(resolveFamilyAnimation([config], product)?.id, config.id);
    assert.equal(resolveFamilyAnimation([config], { ...product, isActive: false }), undefined);
    assert.equal(FamilyAnimationSchema.safeParse({ ...config, compatibilityConfirmed: false }).success, false);
  }
});

test("activation requires a real binding and visual compatibility confirmation", () => {
  for (const change of [
    { productId: null }, { productSlug: "" }, { compatibilityConfirmed: false },
  ]) assert.equal(FamilyAnimationSchema.safeParse({ ...confirmedDoor(), ...change }).success, false);
});

test("disabled and unconfirmed configurations cannot resolve publicly", () => {
  assert.equal(resolveFamilyAnimation([{ ...confirmedDoor(), enabled: false }], door), undefined);
  assert.equal(resolveFamilyAnimation([{ ...confirmedDoor(), compatibilityConfirmed: false }], door), undefined);
});

test("wrong generators, foreign parameters and executable config are rejected", () => {
  const config = confirmedDoor();
  assert.equal(FamilyAnimationSchema.safeParse({ ...config, generator: "wall-light-v1" }).success, false);
  assert.equal(FamilyAnimationSchema.safeParse({ ...config, parameters: { ...config.parameters, script: "alert(1)" } }).success, false);
  assert.equal(FamilyAnimationSchema.safeParse({ ...config, geometryCode: "doSomething()" }).success, false);
  assert.equal(FamilyAnimationSchema.safeParse({ ...config, dimensionsStatus: "approved" }).success, false);
});

test("all family numeric controls enforce finite bounds and integer counts", () => {
  const cases = [
    ["door", "maxOpenDegrees", 111], ["door", "paneCount", 1.5],
    ["railing", "slopeDegrees", 46], ["railing", "balusterCount", 0],
    ["fence", "panelCount", 5], ["fence", "picketCount", -1],
    ["lighting", "slatCount", 9],
  ] as const;
  for (const [family, key, value] of cases) {
    const config = createFamilyAnimation(family, family);
    assert.equal(FamilyAnimationSchema.safeParse({ ...config, parameters: { ...config.parameters, [key]: value } }).success, false);
  }
  assert.equal(FamilyAnimationSchema.safeParse({ ...confirmedDoor(), widthRatio: NaN }).success, false);
  assert.equal(FamilyAnimationSchema.safeParse({ ...confirmedDoor(), partOffsets: { frame: 3, infill: 0, detail: 0, hardware: 0 } }).success, false);
});

test("steps cannot duplicate groups or introduce unreviewed arbitrary camera data", () => {
  const config = confirmedDoor();
  assert.equal(FamilyAnimationSchema.safeParse({ ...config, steps: [config.steps[0], config.steps[0]] }).success, false);
  assert.equal(FamilyAnimationSchema.safeParse({ ...config, steps: [{ ...config.steps[0], cameraViewId: "external-script" }] }).success, false);
});

test("real component close-ups are separate, validated, admin-ready attachments", () => {
  const config = createFamilyAnimation("door", "door");
  const legacy = { ...config } as Partial<typeof config>;
  delete legacy.components;
  const parsedLegacy = FamilyAnimationSchema.safeParse(legacy);
  assert.equal(parsedLegacy.success, true, "older showroom configurations stay compatible");
  if (parsedLegacy.success) assert.deepEqual(parsedLegacy.data.components, []);

  const detail = { id: "top-hinge", partId: "hardware", title: "Top hinge", imageUrl: "/images/door-hinge-detail.webp", description: "Catalog close-up." };
  const withDetail = FamilyAnimationSchema.safeParse({ ...config, components: [detail] });
  assert.equal(withDetail.success, true);
  assert.equal(FamilyAnimationSchema.safeParse({ ...config, components: [{ ...detail, imageUrl: "javascript:alert(1)" }] }).success, false);
  assert.equal(FamilyAnimationSchema.safeParse({ ...config, components: [detail, detail] }).success, false);
  assert.equal(FamilyAnimationSchema.safeParse({ ...config, components: Array.from({ length: 13 }, (_, i) => ({ ...detail, id: `detail-${i}` })) }).success, false);
});

test("publication prevents duplicate IDs and multiple animations on one design", () => {
  const config = confirmedDoor();
  const errors = animationPublicationErrors([config, { ...config }], [door]);
  assert(errors.some((error) => error.includes("Duplicate")));
  assert(errors.some((error) => error.includes("Only one")));
});

test("revision increases beyond restored history and quotes can identify it", () => {
  const config = confirmedDoor();
  const revised = reviseFamilyAnimations([config], [[{ ...config, revision: 2 }], [{ ...config, revision: 7 }]]);
  assert.equal(revised[0].revision, 8);
  assert.equal(revised[0].productId, door.id);
  assert.equal(revised[0].generator, "door-panel-v1");
  assert.equal(config.revision, 1, "original/restorable object is not mutated");
});
