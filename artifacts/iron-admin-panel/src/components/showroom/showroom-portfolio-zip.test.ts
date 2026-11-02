import assert from "node:assert/strict";
import { File as NodeFile } from "node:buffer";
import test from "node:test";
import { strToU8, zipSync } from "fflate";
import { parseShowroomPinProposalCsv, readShowroomCatalogArchive, SHOWROOM_ARCHIVE_LIMIT_MB } from "./showroom-portfolio-zip.ts";

test("parses repeated image rows into one product with all proposed pins", () => {
  const csv = [
    "producto,nombre,categoria_web,tipo_imagen_web,ruta_imagen,pin_principal_id,pines_adicionales_ids,todos_los_pines_ids",
    'MF-01,"Horizon, Modern",Fencing,product,images/MF-01_white.png,exterior:exterior-fence,,exterior:exterior-fence',
    "mf-01,Horizon,Fencing,assembly,images/MF-01_exploded.png,exterior:exterior-fence,fencing:fence-privacy,exterior:exterior-fence | fencing:fence-privacy",
    "MF-01,Horizon,Fencing,installed,images/MF-01_installed.png,exterior:exterior-fence,fencing:fence-privacy,exterior:exterior-fence | fencing:fence-privacy",
  ].join("\r\n");

  const proposals = parseShowroomPinProposalCsv(csv);

  assert.deepEqual(proposals?.get("MF-01"), {
    id: "MF-01",
    name: "Horizon, Modern",
    category: "Fencing",
    pinIds: ["exterior:exterior-fence", "fencing:fence-privacy"],
    imagePaths: {
      product: ["images/MF-01_white.png"],
      assembly: ["images/MF-01_exploded.png"],
      installed: ["images/MF-01_installed.png"],
    },
  });
});

test("ignores unrelated CSVs and rejects conflicting product categories", () => {
  assert.equal(parseShowroomPinProposalCsv("id,name\nMF-01,Horizon"), null);
  assert.throws(
    () => parseShowroomPinProposalCsv([
      "producto,categoria_web,pin_principal_id",
      "MF-01,Fencing,exterior:exterior-fence",
      "MF-01,Lighting,lighting:entry-lighting",
    ].join("\n")),
    /categorías web distintas/,
  );
});

test("supports catalog-sized archives and gives the actual size when rejecting an oversized ZIP", async () => {
  assert.equal(SHOWROOM_ARCHIVE_LIMIT_MB, 512);
  const oversized = { name: "all-products.zip", size: 513 * 1024 * 1024 } as File;
  await assert.rejects(readShowroomCatalogArchive(oversized), /513\.0 MB.*512 MB/);
  await assert.rejects(readShowroomCatalogArchive(new NodeFile([], "empty.zip") as unknown as File), /está vacío/);
});

test("imports and groups an image-only ZIP directly from its CSV without catalog.json", async () => {
  const csv = [
    "producto,nombre,categoria_web,tipo_imagen_web,ruta_imagen,pin_principal_id,pines_adicionales_ids",
    "MF-01,Horizon,Fencing,product,images/MF-01_white.png,exterior:exterior-fence,fencing:fence-privacy",
    "MF-01,Horizon,Fencing,assembly,images/MF-01_exploded.png,exterior:exterior-fence,fencing:fence-privacy",
    "MF-01,Horizon,Fencing,installed,images/MF-01_installed.png,exterior:exterior-fence,fencing:fence-privacy",
  ].join("\n");
  const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0]);
  const zip = zipSync({
    "Asignacion_Por_Imagen.csv": strToU8(csv),
    "images/MF-01_white.png": png,
    "images/MF-01_exploded.png": png,
    "images/MF-01_installed.png": png,
  });
  globalThis.File ??= NodeFile;
  const archive = new NodeFile([zip], "catalog.zip", { type: "application/zip" }) as unknown as File;

  const models = await readShowroomCatalogArchive(archive);

  assert.equal(models.length, 1);
  assert.equal(models[0].id, "MF-01");
  assert.equal(models[0].name, "Horizon");
  assert.equal(models[0].category, "Fencing");
  assert.deepEqual(models[0].imageViews, ["product", "assembly", "installed"]);
  assert.deepEqual(models[0].proposedPinIds, ["exterior:exterior-fence", "fencing:fence-privacy"]);
  assert.equal(models[0].files.length, 3);
});

test("accepts a bulk package of 49 products and 147 CSV-mapped images", async () => {
  const lines = ["producto,nombre,categoria_web,tipo_imagen_web,ruta_imagen,todos_los_pines_ids"];
  const entries: Record<string, Uint8Array> = {};
  const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0]);
  const imageRoles = [
    ["product", "white"],
    ["assembly", "exploded"],
    ["installed", "installed"],
  ] as const;
  for (let index = 1; index <= 49; index += 1) {
    const id = `MF-${String(index).padStart(2, "0")}`;
    for (const [role, suffix] of imageRoles) {
      const path = `models/${id}/${id}_${suffix}.png`;
      lines.push(`${id},Model ${index},Fencing,${role},${path},exterior:exterior-fence | fencing:fence-privacy`);
      entries[path] = png;
    }
  }
  entries["Asignacion_Por_Imagen.csv"] = strToU8(lines.join("\n"));
  globalThis.File ??= NodeFile;
  const archive = new NodeFile([zipSync(entries)], "bulk-catalog.zip", { type: "application/zip" }) as unknown as File;

  const models = await readShowroomCatalogArchive(archive);

  assert.equal(models.length, 49);
  assert.equal(models.reduce((sum, model) => sum + model.files.length, 0), 147);
  assert.equal(models.filter((model) => model.proposedPinIds.length === 2).length, 49);
});
