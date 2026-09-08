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
    if (!contentType.startsWith("image/")) {
      res.status(400).json({ error: "Only image files can be uploaded to products" });
      return;
    }
    if (size > 12 * 1024 * 1024) {
      res.status(400).json({ error: "Product images must be smaller than 12 MB" });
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