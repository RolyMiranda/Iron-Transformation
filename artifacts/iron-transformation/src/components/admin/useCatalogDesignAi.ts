import { useCallback, useEffect, useRef, useState } from "react";
import {
  useAnalyzeAdminCatalogDesign,
  type CatalogDesignAnalysisInput,
  type CatalogDesignSuggestions,
} from "@workspace/api-client-react";

type CatalogDesignCategory = CatalogDesignAnalysisInput["category"];
type CatalogDesignImage = CatalogDesignAnalysisInput["images"][number];
type CatalogDesignAiOptions = {
  category: CatalogDesignCategory;
  optionType?: CatalogDesignAnalysisInput["optionType"];
  doorType?: CatalogDesignAnalysisInput["doorType"];
  onSuggestions: (suggestions: CatalogDesignSuggestions) => void;
};

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function readBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.onload = () => {
      const value = String(reader.result);
      resolve(value.includes(",") ? value.slice(value.indexOf(",") + 1) : value);
    };
    reader.readAsDataURL(blob);
  });
}

async function compressForAnalysis(file: File): Promise<CatalogDesignImage> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error("Para el análisis con IA, usa una imagen JPG, PNG o WebP.");
  }

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No se pudo preparar la imagen.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    if (!blob) throw new Error("No se pudo comprimir la imagen.");
    return { imageData: await readBase64(blob), mimeType: "image/jpeg" };
  } catch (error) {
    if (error instanceof Error && error.message !== "No se pudo preparar la imagen.") {
      return { imageData: await readBase64(file), mimeType: file.type as CatalogDesignImage["mimeType"] };
    }
    throw error;
  }
}

export function useCatalogDesignAi({
  category,
  optionType,
  doorType,
  onSuggestions,
}: CatalogDesignAiOptions) {
  const analyze = useAnalyzeAdminCatalogDesign();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState("");
  const [hasSuggestions, setHasSuggestions] = useState(false);
  const [canRetry, setCanRetry] = useState(false);
  const filesRef = useRef<File[]>([]);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestRef = useRef(0);

  const analyzeFiles = useCallback(async (files: File[]) => {
    if (!files.length) return;
    const requestId = ++requestRef.current;
    setIsAnalyzing(true);
    setError("");
    setHasSuggestions(false);
    setCanRetry(true);
    try {
      const images = await Promise.all(files.map(compressForAnalysis));
      const result = await analyze.mutateAsync({
        data: {
          category,
          ...(optionType ? { optionType } : {}),
          ...(doorType ? { doorType } : {}),
          images,
        },
      });
      if (requestId !== requestRef.current) return;
      onSuggestions(result);
      setHasSuggestions(true);
    } catch (analysisError) {
      if (requestId === requestRef.current) {
        setError(analysisError instanceof Error ? analysisError.message : "No se pudo analizar el diseño.");
      }
    } finally {
      if (requestId === requestRef.current) setIsAnalyzing(false);
    }
  }, [analyze.mutateAsync, category, doorType, onSuggestions, optionType]);

  const onFileSelected = useCallback((file: File) => {
    setHasSuggestions(false);
    if (!file.type.startsWith("image/")) {
      setCanRetry(filesRef.current.length > 0);
      setError("Selecciona un archivo de imagen.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setCanRetry(filesRef.current.length > 0);
      setError("La imagen debe pesar 8 MB o menos para analizarla.");
      return;
    }
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setCanRetry(filesRef.current.length > 0);
      setError("Para el análisis con IA, usa una imagen JPG, PNG o WebP.");
      return;
    }
    setError("");
    const key = `${file.name}:${file.size}:${file.lastModified}`;
    if (!filesRef.current.some((item) => `${item.name}:${item.size}:${item.lastModified}` === key)) {
      filesRef.current = [...filesRef.current, file].slice(-6);
    }
    setCanRetry(filesRef.current.length > 0);
    if (timerRef.current) clearTimeout(timerRef.current);
    const files = [...filesRef.current];
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      void analyzeFiles(files);
    }, 500);
  }, [analyzeFiles]);

  const retry = useCallback(() => {
    void analyzeFiles([...filesRef.current]);
  }, [analyzeFiles]);

  const reset = useCallback(() => {
    requestRef.current += 1;
    filesRef.current = [];
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIsAnalyzing(false);
    setError("");
    setHasSuggestions(false);
    setCanRetry(false);
  }, []);

  useEffect(() => () => {
    requestRef.current += 1;
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  return { onFileSelected, isAnalyzing, error, hasSuggestions, canRetry, retry, reset };
}