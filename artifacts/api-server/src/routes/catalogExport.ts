import { ZipArchive } from "archiver";
import { Router, type IRouter } from "express";
import { fullAdminAuth } from "../middleware/adminAuth";
import { CatalogExportAssetError, prepareCatalogExport } from "../lib/catalogExport";

const router: IRouter = Router();

router.get("/admin/catalog-export", fullAdminAuth, async (req, res): Promise<void> => {
  try {
    const prepared = await prepareCatalogExport();
    const archive = new ZipArchive({ zlib: { level: 6 } });
    const filename = `iron-transformation-catalogs-${prepared.generatedAt.slice(0, 10)}.zip`;

    res.status(200);
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");

    const failArchive = (error: Error) => {
      req.log.error({ err: error }, "Catalog ZIP generation failed");
      archive.abort();
      if (res.headersSent) {
        res.destroy(error);
      } else {
        res.status(500).json({ error: "No se pudo preparar la exportación de catálogos." });
      }
    };
    archive.on("warning", (error) => {
      failArchive(error);
    });
    archive.on("error", (error) => {
      failArchive(error);
    });
    res.on("close", () => {
      if (!res.writableEnded) archive.abort();
    });

    archive.pipe(res);
    for (const entry of prepared.entries) {
      if ("content" in entry) {
        archive.append(entry.content, { name: entry.name });
      } else {
        archive.append(entry.openStream(), { name: entry.name });
      }
    }
    await archive.finalize();
  } catch (error) {
    if (error instanceof CatalogExportAssetError) {
      res.status(424).json({
        error: error.message,
        missingCount: error.missingAssets.length,
        missingAssets: error.missingAssets.slice(0, 30),
      });
      return;
    }
    req.log.error({ err: error }, "Could not prepare catalog ZIP");
    if (res.headersSent) {
      res.destroy(error instanceof Error ? error : new Error("Catalog ZIP generation failed"));
      return;
    }
    res.status(500).json({ error: "No se pudo preparar la exportación de catálogos." });
  }
});

export default router;
