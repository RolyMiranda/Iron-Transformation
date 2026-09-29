import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/iron-transformation-design-system/components/ui/alert";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/iron-transformation-design-system/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@workspace/iron-transformation-design-system/components/ui/empty";
import { Separator } from "@workspace/iron-transformation-design-system/components/ui/separator";
import { Skeleton } from "@workspace/iron-transformation-design-system/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/iron-transformation-design-system/components/ui/table";

type QuoteStage =
  | "project"
  | "contact"
  | "visit"
  | "submission"
  | "submit_error"
  | "unknown";

export type QuoteAbandonmentData = {
  idleThresholdMinutes: number;
  count: number;
  byStage: Array<{ stage: QuoteStage; count: number }>;
  records: Array<{
    anonymousId: string;
    stage: QuoteStage;
    projectType: string | null;
    source: "home" | "quote" | "service" | "other" | null;
    lastActivityAt: string;
    validationFailures: number;
    submitFailures: number;
  }>;
  recordLimit: number;
};

export type QuoteAbandonmentPanelProps = {
  data: QuoteAbandonmentData | null;
  loading: boolean;
  error: boolean;
};

const STAGE_LABELS: Record<QuoteStage, string> = {
  project: "Proyecto",
  contact: "Contacto",
  visit: "Visita",
  submission: "Envío",
  submit_error: "Error de envío",
  unknown: "Etapa no identificada",
};

const SOURCE_LABELS: Record<
  NonNullable<QuoteAbandonmentData["records"][number]["source"]>,
  string
> = {
  home: "Inicio",
  quote: "Cotizaciones",
  service: "Servicios",
  other: "Otra página",
};

function formatCount(value: number) {
  return value.toLocaleString("es-US");
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Fecha no disponible";
  return new Intl.DateTimeFormat("es-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function stageLabel(stage: QuoteStage) {
  return STAGE_LABELS[stage];
}

function LoadingState() {
  return (
    <div className="grid gap-4" aria-label="Cargando abandono de cotizaciones" data-testid="state-quote-abandonment-loading">
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
      <Skeleton className="h-64 w-full" />
      <Skeleton className="h-52 w-full" />
    </div>
  );
}

export default function QuoteAbandonmentPanel({
  data,
  loading,
  error,
}: QuoteAbandonmentPanelProps) {
  if (loading) return <LoadingState />;

  if (error) {
    return (
      <Alert variant="destructive" data-testid="state-quote-abandonment-error">
        <AlertTitle>No se pudo cargar el abandono de cotizaciones</AlertTitle>
        <AlertDescription>
          La información de esta sección no está disponible en este momento.
          Inténtalo de nuevo más tarde.
        </AlertDescription>
      </Alert>
    );
  }

  if (!data) {
    return (
      <Empty className="border border-border" data-testid="state-quote-abandonment-empty">
        <EmptyHeader>
          <EmptyTitle>No hay datos de abandono</EmptyTitle>
          <EmptyDescription>
            Aún no hay intentos de cotización consentidos que hayan superado la
            regla de inactividad.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const sortedRecords = [...data.records].sort(
    (first, second) =>
      new Date(second.lastActivityAt).getTime() -
      new Date(first.lastActivityAt).getTime(),
  );

  return (
    <section className="grid gap-6" aria-labelledby="quote-abandonment-title" data-testid="panel-quote-abandonment">
      <div>
        <h2 id="quote-abandonment-title" className="text-xl font-semibold tracking-tight">
          Abandono de cotizaciones
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Dónde se detienen los intentos de cotización con consentimiento de
          analítica, sin identificar a la persona.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card data-testid="card-quote-abandonment-total">
          <CardHeader className="pb-3">
            <CardDescription>Intentos abandonados</CardDescription>
            <CardTitle className="font-mono text-3xl" data-testid="text-quote-abandonment-count">
              {formatCount(data.count)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Total dentro de la ventana de datos disponible.
            </p>
          </CardContent>
        </Card>

        <Card data-testid="card-quote-abandonment-rule">
          <CardHeader className="pb-3">
            <CardDescription>Regla de inactividad</CardDescription>
            <CardTitle className="font-mono text-3xl" data-testid="text-quote-abandonment-threshold">
              {formatCount(data.idleThresholdMinutes)} min
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Se cuenta como abandono cuando un intento consentido no registra
              actividad durante este tiempo. No significa que la persona haya
              rechazado el contacto.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card data-testid="card-quote-abandonment-stages">
        <CardHeader>
          <CardTitle>Etapa en la que se detuvieron</CardTitle>
          <CardDescription>
            Los conteos son agregados y no incluyen datos de contacto.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {data.byStage.length === 0 ? (
            <p className="text-sm text-muted-foreground" data-testid="text-quote-abandonment-stages-empty">
              No hay etapas registradas.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.byStage.map((item) => (
                <div
                  key={item.stage}
                  className="flex items-center justify-between gap-3 border border-border p-4"
                  data-testid={`stage-quote-abandonment-${item.stage}`}
                >
                  <span className="text-sm">{stageLabel(item.stage)}</span>
                  <Badge variant="secondary" data-testid={`count-quote-abandonment-${item.stage}`}>
                    {formatCount(item.count)}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card data-testid="card-quote-abandonment-records">
        <CardHeader>
          <CardTitle>Últimos registros anónimos</CardTitle>
          <CardDescription>
            Solo se muestra una muestra de {formatCount(data.recordLimit)} registros
            como máximo. No se muestran nombres, correos, direcciones ni
            identificadores completos.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sortedRecords.length === 0 ? (
            <Empty className="border border-border" data-testid="state-quote-abandonment-records-empty">
              <EmptyHeader>
                <EmptyTitle>No hay registros recientes</EmptyTitle>
                <EmptyDescription>
                  Cuando un intento cumpla la regla de inactividad, aparecerá
                  aquí con información operativa anonimizada.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Registro</TableHead>
                  <TableHead>Etapa</TableHead>
                  <TableHead>Proyecto</TableHead>
                  <TableHead>Origen</TableHead>
                  <TableHead>Última actividad</TableHead>
                  <TableHead className="text-right">Validaciones</TableHead>
                  <TableHead className="text-right">Envíos fallidos</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedRecords.map((record, index) => (
                  <TableRow key={`${record.lastActivityAt}-${index}`} data-testid={`row-quote-abandonment-${index}`}>
                    <TableCell className="font-medium">
                      <span data-testid={`text-quote-abandonment-record-${index}`}>
                        Registro anónimo {index + 1}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{stageLabel(record.stage)}</Badge>
                    </TableCell>
                    <TableCell>{record.projectType || "No indicado"}</TableCell>
                    <TableCell>
                      {record.source ? SOURCE_LABELS[record.source] : "No disponible"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      <time dateTime={record.lastActivityAt}>
                        {formatDate(record.lastActivityAt)}
                      </time>
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {formatCount(record.validationFailures)}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {formatCount(record.submitFailures)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Separator />
      <p className="text-xs text-muted-foreground" data-testid="text-quote-abandonment-privacy-note">
        Esta vista usa únicamente registros con consentimiento y datos
        agregados o anonimizados para ayudar a mejorar el flujo de cotización.
      </p>
    </section>
  );
}