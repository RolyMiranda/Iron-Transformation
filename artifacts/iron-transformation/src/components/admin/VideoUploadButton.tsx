import { useRef } from "react";
import { Loader2, Upload } from "lucide-react";
import { useUpload } from "@workspace/object-storage-web";
import { useToast } from "@/hooks/use-toast";

interface VideoUploadButtonProps {
  onUploaded: (url: string) => void;
}

export function VideoUploadButton({ onUploaded }: VideoUploadButtonProps) {
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const { uploadFile, isUploading } = useUpload({
    basePath: "/api/admin/storage",
    onSuccess: (response: { objectPath: string }) => onUploaded(`/api/storage${response.objectPath}`),
    onError: (error: Error) => toast({ title: "Falló la carga del video", description: error.message, variant: "destructive" }),
  });

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime"
        className="hidden"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (file) await uploadFile(file);
          event.target.value = "";
        }}
        disabled={isUploading}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={isUploading}
        className="inline-flex items-center gap-2 border border-border px-3 py-2 text-xs font-bold uppercase tracking-widest text-muted-foreground hover:border-foreground hover:text-foreground disabled:opacity-50"
        data-testid="button-upload-reel-video"
      >
        {isUploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
        {isUploading ? "Subiendo…" : "Subir video"}
      </button>
    </>
  );
}