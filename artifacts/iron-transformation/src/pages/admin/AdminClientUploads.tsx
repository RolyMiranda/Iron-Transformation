import React, { useState, useRef } from "react";
import { Link } from "wouter";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import {
  useListClientUploadLinks,
  useCreateClientUploadLink,
  useRevokeClientUploadLink,
  useListClientUploadedFiles,
  getListClientUploadLinksQueryKey,
  getListClientUploadedFilesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Copy,
  Plus,
  Ban,
  Link as LinkIcon,
  FileIcon,
  Download,
  ExternalLink,
  ImageIcon,
  FileTextIcon,
  Loader2,
} from "lucide-react";

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

function UploadFilesViewer({ linkId }: { linkId: number }) {
  const { data: files, isLoading } = useListClientUploadedFiles(linkId, {
    query: { enabled: !!linkId, queryKey: getListClientUploadedFilesQueryKey(linkId) },
  });
  
  const [downloadingFileId, setDownloadingFileId] = useState<number | null>(null);

  const handleDownload = async (fileId: number, originalFilename: string) => {
    try {
      setDownloadingFileId(fileId);
      const res = await fetch(`/api/client-uploads/files/${fileId}/download`);
      if (res.ok) {
        const blobUrl = URL.createObjectURL(await res.blob());
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = originalFilename;
        a.target = "_blank";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
      }
    } catch (error) {
      console.error("Failed to get download URL", error);
    } finally {
      setDownloadingFileId(null);
    }
  };

  if (isLoading) {
    return <div className="text-xs text-muted-foreground animate-pulse p-4">Cargando archivos...</div>;
  }

  if (!files || files.length === 0) {
    return <div className="text-xs text-muted-foreground p-4">No hay archivos subidos todavía.</div>;
  }

  return (
    <div className="grid gap-3 pt-2 pb-4">
      {files.map((file) => {
        const isImage = file.contentType.startsWith("image/");
        const isPDF = file.contentType === "application/pdf";
        return (
          <div
            key={file.id}
            className="flex items-center justify-between border border-border bg-muted/20 rounded-md p-3"
          >
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-secondary text-primary rounded-md">
                {isImage ? (
                  <ImageIcon className="h-5 w-5" />
                ) : isPDF ? (
                  <FileTextIcon className="h-5 w-5" />
                ) : (
                  <FileIcon className="h-5 w-5" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate" title={file.originalFilename}>
                  {file.originalFilename}
                </p>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{formatBytes(file.size)}</span>
                  <span>&bull;</span>
                  <span>{format(new Date(file.createdAt), "d MMM yyyy, HH:mm", { locale: es })}</span>
                </div>
              </div>
            </div>
            
            <Button
              variant="outline"
              size="sm"
              className="shrink-0 ml-4"
              onClick={() => handleDownload(file.id, file.originalFilename)}
              disabled={downloadingFileId === file.id}
            >
              {downloadingFileId === file.id ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isImage || isPDF ? (
                <><ExternalLink className="h-4 w-4 mr-2" /> Abrir</>
              ) : (
                <><Download className="h-4 w-4 mr-2" /> Descargar</>
              )}
            </Button>
          </div>
        );
      })}
    </div>
  );
}

export default function AdminClientUploads() {
  const { data: links, isLoading } = useListClientUploadLinks();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const createLink = useCreateClientUploadLink();
  const revokeLink = useRevokeClientUploadLink();

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [newExpiresIn, setNewExpiresIn] = useState("7");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const getPublicUrl = (token: string) => {
    return `${window.location.origin}/project-upload/${token}`;
  };

  const handleCopy = (token: string) => {
    navigator.clipboard.writeText(getPublicUrl(token));
    toast({
      title: "Enlace copiado",
      description: "El enlace público ha sido copiado al portapapeles.",
    });
  };

  const handleCreate = async () => {
    if (!newLabel.trim()) {
      toast({
        title: "Etiqueta requerida",
        description: "Por favor, ingresa un nombre o etiqueta para el proyecto.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await createLink.mutateAsync({
        data: {
          label: newLabel,
          notes: newNotes || undefined,
          expiresInDays: parseInt(newExpiresIn, 10),
        },
      });
      
      queryClient.invalidateQueries({ queryKey: getListClientUploadLinksQueryKey() });
      toast({
        title: "Enlace creado",
        description: "El enlace ha sido creado exitosamente.",
      });
      
      setCreateDialogOpen(false);
      setNewLabel("");
      setNewNotes("");
      setNewExpiresIn("7");
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudo crear el enlace.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRevoke = async (id: number) => {
    if (!window.confirm("¿Estás seguro de que deseas revocar este enlace? El cliente ya no podrá subir más archivos.")) {
      return;
    }

    try {
      await revokeLink.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: getListClientUploadLinksQueryKey() });
      toast({
        title: "Enlace revocado",
        description: "El enlace ha sido revocado y ya no aceptará subidas.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudo revocar el enlace.",
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-primary mb-2">
          Gestión de Archivos
        </p>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <h1 className="text-3xl font-display font-bold tracking-tight text-foreground sm:text-4xl">
            Portal de Subidas
          </h1>
          
          <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Nuevo enlace
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>Crear enlace de subida</DialogTitle>
                <DialogDescription>
                  Genera un enlace seguro para que el cliente envíe fotos o PDFs.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <label htmlFor="label" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Proyecto o Cliente
                  </label>
                  <Input
                    id="label"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder="Ej. Residencia Smith"
                    autoFocus
                  />
                </div>
                <div className="grid gap-2">
                  <label htmlFor="notes" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Notas internas (opcional)
                  </label>
                  <Textarea
                    id="notes"
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    placeholder="Referencias de la cotización..."
                    className="resize-none"
                  />
                </div>
                <div className="grid gap-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Expiración
                  </label>
                  <Select value={newExpiresIn} onValueChange={setNewExpiresIn}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecciona expiración" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">24 horas</SelectItem>
                      <SelectItem value="3">3 días</SelectItem>
                      <SelectItem value="7">7 días</SelectItem>
                      <SelectItem value="14">14 días</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setCreateDialogOpen(false)} disabled={isSubmitting}>
                  Cancelar
                </Button>
                <Button onClick={handleCreate} disabled={isSubmitting || !newLabel.trim()}>
                  {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Generar enlace
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Crea enlaces temporales para que los clientes te envíen archivos pesados de forma segura, sin necesidad de cuenta.
        </p>
      </div>

      <div className="grid gap-4">
        {!links || links.length === 0 ? (
          <div className="border border-dashed border-border rounded-lg p-12 text-center">
            <p className="text-sm font-medium text-foreground">No hay enlaces activos</p>
            <p className="text-xs text-muted-foreground mt-1">
              Crea un enlace para comenzar a recibir archivos.
            </p>
          </div>
        ) : (
          links.map((link) => {
            const isExpired = new Date(link.expiresAt) < new Date();
            const isActive = !link.isRevoked && !isExpired;
            
            return (
              <div key={link.id} className="border border-border bg-card shadow-sm rounded-lg overflow-hidden">
                <div className="p-4 sm:p-6">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-3 mb-1">
                        <h2 className="text-lg font-bold">{link.label}</h2>
                        {isActive ? (
                          <Badge variant="default" className="bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20 border-emerald-500/20">
                            Activo
                          </Badge>
                        ) : link.isRevoked ? (
                          <Badge variant="secondary">Revocado</Badge>
                        ) : (
                          <Badge variant="outline" className="text-amber-600 border-amber-500/30">Expirado</Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground space-y-1">
                        <p>Creado el {format(new Date(link.createdAt), "d MMM yyyy, HH:mm", { locale: es })}</p>
                        <p>Expira el {format(new Date(link.expiresAt), "d MMM yyyy, HH:mm", { locale: es })}</p>
                        {link.notes && <p className="mt-2 text-foreground/80 border-l-2 border-primary/30 pl-2 py-0.5">Nota: {link.notes}</p>}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 shrink-0">
                      {isActive && (
                        <>
                          <Button
                            variant="secondary"
                            size="sm"
                            className="bg-primary/5 hover:bg-primary/10 text-primary border-primary/20"
                            onClick={() => handleCopy(link.token)}
                          >
                            <Copy className="mr-2 h-4 w-4" />
                            Copiar URL
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-destructive hover:bg-destructive/10 border-destructive/20"
                            onClick={() => handleRevoke(link.id)}
                          >
                            <Ban className="mr-2 h-4 w-4" />
                            Revocar
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="bg-secondary/30 border-t border-border px-4 sm:px-6">
                  <Accordion type="single" collapsible className="w-full">
                    <AccordionItem value="files" className="border-none">
                      <AccordionTrigger className="hover:no-underline py-3">
                        <div className="flex items-center text-sm font-semibold text-foreground">
                          <FileIcon className="mr-2 h-4 w-4 text-primary" />
                          Archivos subidos
                          <Badge variant="secondary" className="ml-3 font-mono text-[10px]">
                            {link.fileCount}
                          </Badge>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent>
                        <UploadFilesViewer linkId={link.id} />
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
