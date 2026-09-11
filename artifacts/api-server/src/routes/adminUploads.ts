import { RequestUploadUrlBody, RequestUploadUrlResponse } from "@workspace/api-zod";
import { Router, type IRouter, type Request, type Response } from "express";
import { adminAuth } from "../middleware/adminAuth";
import { ObjectStorageService } from "../lib/objectStorage";
import { createLocalUpload, isLocalStorage } from "../lib/localStorage";

const router: IRouter = Router();
const objectStorageService = new ObjectStorageService();

router.post(
  "/admin/storage/uploads/request-url",
  adminAuth,
  async (req: Request, res: Response): Promise<void> => {
    const parsed = RequestUploadUrlBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Missing or invalid required fields" });
      return;
    }

    const { name, size, contentType } = parsed.data;
    const isImage = contentType.startsWith("image/");
    const isVideo = contentType.startsWith("video/");
    if (!isImage && !isVideo) {
      res.status(400).json({ error: "Only image or video files can be uploaded" });
      return;
    }
    if (isImage && size > 12 * 1024 * 1024) {
      res.status(400).json({ error: "Product images must be smaller than 12 MB" });
      return;
    }
    if (isVideo && size > 100 * 1024 * 1024) {
      res.status(400).json({ error: "Reel videos must be smaller than 100 MB" });
      return;
    }

    try {
      if (isLocalStorage()) {
        const local = await createLocalUpload(name, contentType);
        res.json(
          RequestUploadUrlResponse.parse({
            ...local,
            metadata: { name, size, contentType },
          }),
        );
        return;
      }

      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);
      res.json(
        RequestUploadUrlResponse.parse({
          uploadURL,
          objectPath,
          metadata: { name, size, contentType },
        }),
      );
    } catch (error) {
      req.log.error({ err: error }, "Error generating admin product image upload URL");
      res.status(500).json({ error: "Failed to generate product image upload URL" });
    }
  },
);

export default router;