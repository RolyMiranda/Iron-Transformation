import { useRef } from "react";
import { Upload, Loader2 } from "lucide-react";
import { useUpload } from "@workspace/object-storage-web";
import { useToast } from "@workspace/iron-transformation-design-system/hooks/use-toast";
import {Button} from "@workspace/iron-transformation-design-system/components/ui/button";

interface ImageUploadButtonProps {
  onUploaded: (url: string) => void;
  onFileSelected?: (file: File) => void;
}

export function ImageUploadButton({ onUploaded, onFileSelected }: ImageUploadButtonProps) {
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);

  const { uploadFile, isUploading } = useUpload({
    basePath: "/api/admin/storage",
    onSuccess: (response: { objectPath: string }) => {
      const url = `/api/storage${response.objectPath}`;
      onUploaded(url);
    },
    onError: (err: Error) => {
      toast({
        title: "Falló la carga",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onFileSelected?.(file);
    await uploadFile(file);
    // Reset so the same file can be re-uploaded if needed
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleChange}
        disabled={isUploading}
      />
      <Button variant="outline" size="sm"
        type="button"
        data-testid="button-upload-image"
        onClick={() => inputRef.current?.click()}
        disabled={isUploading}
         aria-label={isUploading ? "Subiendo imagen" : "Subir archivo de imagen"}
         title="Subir archivo de imagen"
      >
        {isUploading ? (
          <Loader2 className="w-3 h-3 animate-spin" />
        ) : (
          <Upload className="w-3 h-3" />
        )}
        {isUploading ? "Subiendo…" : "Subir"}
      </Button>
    </>
  );
}
