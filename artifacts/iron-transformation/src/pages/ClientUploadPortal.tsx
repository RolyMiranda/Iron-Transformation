import React, { useState, useCallback } from "react";
import { useRoute } from "wouter";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import {
  useGetPublicClientUploadLink,
  useRequestClientUploadUrl,
  useConfirmClientUpload,
  getGetPublicClientUploadLinkQueryKey
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  UploadCloud,
  FileIcon,
  ImageIcon,
  FileTextIcon,
  CheckCircle2,
  AlertCircle,
  X,
  Loader2,
  ArrowRight,
} from "lucide-react";

const ALLOWED_MIME_TYPES = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
  "image/heic": [".heic"],
  "image/heif": [".heif"],
  "application/pdf": [".pdf"],
};

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB

type UploadFileState = {
  id: string;
  file: File;
  progress: number;
  status: "pending" | "uploading" | "success" | "error";
  error?: string;
};

export default function ClientUploadPortal() {
  const [match, params] = useRoute("/project-upload/:token");
  const token = params?.token || "";
  
  const { data: link, isLoading: isLoadingLink, error: linkError } = useGetPublicClientUploadLink(token, {
    query: { enabled: !!token, retry: false, queryKey: getGetPublicClientUploadLinkQueryKey(token) },
  });

  const requestUploadUrl = useRequestClientUploadUrl();
  const confirmUpload = useConfirmClientUpload();
  const { toast } = useToast();

  const [files, setFiles] = useState<UploadFileState[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadComplete, setUploadComplete] = useState(false);
  const [isDragActive, setIsDragActive] = useState(false);

  const handleFiles = (selectedFiles: FileList | File[]) => {
    setUploadComplete(false);
    
    const validFiles: File[] = [];
    Array.from(selectedFiles).forEach((file) => {
      if (file.size > MAX_FILE_SIZE) {
        toast({
          title: "Archivo rechazado",
          description: `${file.name}: Excede los 20MB permitidos.`,
          variant: "destructive",
        });
        return;
      }
      if (!Object.keys(ALLOWED_MIME_TYPES).includes(file.type)) {
        toast({
          title: "Archivo rechazado",
          description: `${file.name}: Formato no soportado.`,
          variant: "destructive",
        });
        return;
      }
      validFiles.push(file);
    });

    if (validFiles.length === 0) return;

    const newFiles = validFiles.map((file) => ({
      id: Math.random().toString(36).substring(2, 9),
      file,
      progress: 0,
      status: "pending" as const,
    }));
    
    setFiles((prev) => [...prev, ...newFiles]);
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragActive(true);
  };

  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragActive(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const onFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFiles(e.target.files);
    }
  };

  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id));
  };

  const processUploads = async () => {
    const pendingFiles = files.filter(f => f.status === "pending" || f.status === "error");
    if (pendingFiles.length === 0) return;

    setIsUploading(true);

    for (const uploadState of pendingFiles) {
      try {
        // 1. Update status
        setFiles(prev => prev.map(f => f.id === uploadState.id ? { ...f, status: "uploading", progress: 10 } : f));
        
        // 2. Request presigned URL
        const res = await requestUploadUrl.mutateAsync({
          token,
          data: {
            name: uploadState.file.name,
            size: uploadState.file.size,
            contentType: uploadState.file.type,
          }
        });

        setFiles(prev => prev.map(f => f.id === uploadState.id ? { ...f, progress: 40 } : f));

        // 3. Upload file directly via fetch (presigned URL or local mock)
        const uploadResponse = await fetch(res.uploadURL, {
          method: "PUT",
          body: uploadState.file,
          headers: {
            "Content-Type": uploadState.file.type,
          }
        });

        if (!uploadResponse.ok) {
          throw new Error("Failed to upload to storage");
        }

        setFiles(prev => prev.map(f => f.id === uploadState.id ? { ...f, progress: 90 } : f));

        // 4. Confirm upload
        await confirmUpload.mutateAsync({
          token,
          data: {
            uploadId: res.uploadId,
            confirmationToken: res.confirmationToken,
          }
        });

        setFiles(prev => prev.map(f => f.id === uploadState.id ? { ...f, status: "success", progress: 100 } : f));
      } catch (error) {
        console.error("Upload error", error);
        setFiles(prev => prev.map(f => f.id === uploadState.id ? { 
          ...f, 
          status: "error", 
          error: "Error de conexión",
          progress: 0 
        } : f));
      }
    }

    setIsUploading(false);
    
    // Check if all current files succeeded
    setFiles(prev => {
      const allSuccess = prev.length > 0 && prev.every(f => f.status === "success");
      if (allSuccess) {
        setUploadComplete(true);
      }
      return prev;
    });
  };

  const resetComplete = () => {
    setFiles([]);
    setUploadComplete(false);
  };

  if (isLoadingLink) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
        <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
        <p className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">Verificando enlace...</p>
      </div>
    );
  }

  if (linkError || !link || !link.isActive) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md border border-border bg-card p-8 text-center rounded-lg shadow-sm">
          <div className="mx-auto w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center mb-4">
            <AlertCircle className="h-6 w-6 text-destructive" />
          </div>
          <h1 className="text-2xl font-display font-bold tracking-tight mb-2">Enlace no disponible</h1>
          <p className="text-sm text-muted-foreground mb-6">
            El enlace que intentas abrir ha expirado, fue revocado o no existe. Por favor, solicita un nuevo enlace al estudio.
          </p>
          <Button variant="outline" className="w-full" onClick={() => window.location.href = "/"}>
            Ir al inicio
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-border bg-card px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-foreground text-background flex items-center justify-center font-display font-bold text-xs">
            IT
          </div>
          <div>
            <h1 className="text-sm font-bold uppercase tracking-wider">Iron Transformation</h1>
            <p className="text-xs text-muted-foreground">Recepción de archivos</p>
          </div>
        </div>
        <div className="text-center sm:text-right">
          <p className="text-xs font-semibold text-primary uppercase tracking-widest">Proyecto</p>
          <p className="text-sm font-bold">{link.label}</p>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-3xl w-full mx-auto p-4 sm:p-8 flex flex-col">
        {uploadComplete ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-12">
            <div className="w-16 h-16 bg-emerald-500/10 rounded-full flex items-center justify-center mb-6">
              <CheckCircle2 className="w-8 h-8 text-emerald-600" />
            </div>
            <h2 className="text-3xl font-display font-bold tracking-tight mb-3">¡Archivos recibidos!</h2>
            <p className="text-muted-foreground max-w-md mx-auto mb-8">
              Gracias por enviar los documentos. Hemos recibido los archivos correctamente de forma segura en nuestro servidor privado.
            </p>
            <Button onClick={resetComplete} variant="outline" className="min-w-[200px]">
              Subir más archivos
            </Button>
          </div>
        ) : (
          <div className="flex-1 flex flex-col">
            <div className="mb-6">
              <h2 className="text-2xl font-display font-bold tracking-tight mb-2">Sube tus archivos</h2>
              <p className="text-sm text-muted-foreground">
                Por favor, arrastra tus fotos (JPG, PNG, WebP) o documentos PDF (máx. 20MB por archivo). 
                La subida es privada y solo nosotros tendremos acceso a estos documentos.
              </p>
            </div>

            {/* Dropzone */}
            <div 
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
              onClick={() => document.getElementById("file-upload")?.click()}
              className={`border-2 border-dashed rounded-lg p-10 flex flex-col items-center justify-center text-center transition-colors cursor-pointer outline-none mb-8 ${
                isDragActive ? "border-primary bg-primary/5" : 
                "border-border bg-card hover:bg-secondary/50 hover:border-primary/50"
              }`}
            >
              <input 
                id="file-upload"
                type="file" 
                multiple 
                className="hidden" 
                onChange={onFileInputChange} 
                accept="image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf"
              />
              <div className={`p-4 rounded-full mb-4 ${isDragActive ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'}`}>
                <UploadCloud className="w-8 h-8" />
              </div>
              <p className="text-base font-semibold mb-1">
                {isDragActive ? "Suelta los archivos aquí..." : "Haz clic o arrastra archivos aquí"}
              </p>
              <p className="text-xs text-muted-foreground">
                JPG, PNG, WebP o PDF hasta 20MB.
              </p>
            </div>

            {/* File List */}
            {files.length > 0 && (
              <div className="flex-1 flex flex-col">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold uppercase tracking-wider">Archivos seleccionados ({files.length})</h3>
                  {!isUploading && (
                    <Button variant="ghost" size="sm" onClick={() => setFiles([])} className="text-muted-foreground h-8">
                      Limpiar lista
                    </Button>
                  )}
                </div>
                
                <div className="space-y-3 mb-8">
                  {files.map(fileState => {
                    const isImage = fileState.file.type.startsWith("image/");
                    const isPDF = fileState.file.type === "application/pdf";
                    
                    return (
                      <div key={fileState.id} className="relative border border-border bg-card rounded-md p-4 overflow-hidden">
                        {/* Progress background */}
                        {fileState.status === "uploading" && (
                          <div 
                            className="absolute left-0 top-0 bottom-0 bg-primary/5 transition-all duration-300 ease-out"
                            style={{ width: `${fileState.progress}%` }}
                          />
                        )}
                        
                        <div className="relative flex items-center gap-4">
                          <div className="w-10 h-10 shrink-0 bg-secondary rounded flex items-center justify-center text-muted-foreground">
                            {isImage ? <ImageIcon className="w-5 h-5" /> : 
                             isPDF ? <FileTextIcon className="w-5 h-5" /> : 
                             <FileIcon className="w-5 h-5" />}
                          </div>
                          
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold truncate" title={fileState.file.name}>
                              {fileState.file.name}
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-xs text-muted-foreground">
                                {(fileState.file.size / (1024 * 1024)).toFixed(2)} MB
                              </span>
                              
                              {fileState.status === "uploading" && (
                                <>
                                  <span className="text-xs text-muted-foreground">&bull;</span>
                                  <span className="text-[10px] font-bold text-primary uppercase tracking-wider">
                                    Subiendo {fileState.progress}%
                                  </span>
                                </>
                              )}
                              
                              {fileState.status === "success" && (
                                <>
                                  <span className="text-xs text-muted-foreground">&bull;</span>
                                  <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1 uppercase tracking-wider">
                                    <CheckCircle2 className="w-3 h-3" /> Completado
                                  </span>
                                </>
                              )}
                              
                              {fileState.status === "error" && (
                                <>
                                  <span className="text-xs text-muted-foreground">&bull;</span>
                                  <span className="text-[10px] font-bold text-destructive flex items-center gap-1 uppercase tracking-wider">
                                    <AlertCircle className="w-3 h-3" /> {fileState.error}
                                  </span>
                                </>
                              )}
                            </div>
                            
                            {fileState.status === "uploading" && (
                              <Progress value={fileState.progress} className="h-1 mt-2" />
                            )}
                          </div>

                          {(fileState.status === "pending" || fileState.status === "error") && !isUploading && (
                            <button
                              type="button"
                              onClick={() => removeFile(fileState.id)}
                              className="w-8 h-8 shrink-0 flex items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                              aria-label="Quitar archivo"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-auto pt-4 border-t border-border flex justify-end">
                  <Button 
                    size="lg" 
                    onClick={processUploads} 
                    disabled={isUploading || files.every(f => f.status === "success")}
                    className="w-full sm:w-auto"
                  >
                    {isUploading ? (
                      <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Subiendo archivos...</>
                    ) : (
                      <>Comenzar subida <ArrowRight className="w-4 h-4 ml-2" /></>
                    )}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card py-6 text-center">
        <p className="text-xs text-muted-foreground">
          Los archivos se cifran durante la transferencia y expiran el {format(new Date(link.expiresAt), "d 'de' MMMM", { locale: es })}.
        </p>
      </footer>
    </div>
  );
}
