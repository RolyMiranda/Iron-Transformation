import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/iron-transformation-design-system/components/ui/select";
import type { Quote, QuoteUpdate, QuoteWorkflow } from "@workspace/api-client-react";

type FieldDefinition = {
  key: string;
  label: string;
  kind: "text" | "email" | "tel" | "textarea" | "date" | "number" | "boolean" | "select";
  options?: { label: string; value: string }[];
  step?: string;
};

type EditableQuoteField = keyof Pick<
  QuoteUpdate,
  "customerName" | "customerPhone" | "customerEmail" | "siteAddress" | "city" | "siteState" | "zipCode" | "projectType" | "customerType" | "notes"
>;

const leadFields: Array<FieldDefinition & { key: EditableQuoteField }> = [
  { key: "customerName", label: "Nombre del cliente", kind: "text" },
  { key: "customerPhone", label: "Teléfono", kind: "tel" },
  { key: "customerEmail", label: "Correo electrónico", kind: "email" },
  { key: "siteAddress", label: "Dirección del proyecto", kind: "text" },
  { key: "city", label: "Ciudad", kind: "text" },
  { key: "siteState", label: "Estado", kind: "text" },
  { key: "zipCode", label: "Código postal", kind: "text" },
  {
    key: "customerType",
    label: "Tipo de cliente",
    kind: "select",
    options: [
      { value: "homeowner", label: "Propietario" },
      { value: "contractor", label: "Contratista / builder" },
      { value: "designer", label: "Diseñador / arquitecto" },
      { value: "business", label: "Empresa / HOA" },
    ],
  },
  { key: "projectType", label: "Tipo de trabajo", kind: "text" },
  { key: "notes", label: "Descripción del proyecto", kind: "textarea" },
];

const fieldsByStage: Record<number, FieldDefinition[]> = {
  0: [
    {
      key: "manualChannel",
      label: "Canal de origen",
      kind: "select",
      options: [
        { value: "web_form", label: "Formulario web" },
        { value: "google_ads", label: "Google Ads" },
        { value: "phone", label: "Teléfono" },
        { value: "web_chat", label: "Chat web" },
        { value: "referral", label: "Referido" },
        { value: "contractor", label: "Contratista" },
        { value: "social", label: "Redes sociales" },
      ],
    },
  ],
  1: [
    { key: "contactDate", label: "Fecha de contacto", kind: "date" },
    { key: "desiredDate", label: "Fecha deseada del trabajo", kind: "date" },
    { key: "contactNotes", label: "Notas de contacto", kind: "textarea" },
  ],
  2: [
    { key: "siteVisitDate", label: "Fecha de visita", kind: "date" },
    { key: "siteMeasurements", label: "Medidas del sitio", kind: "textarea" },
    { key: "sitePhotosTaken", label: "Fotos del sitio tomadas", kind: "boolean" },
    { key: "visitNotes", label: "Notas de visita", kind: "textarea" },
  ],
  3: [
    { key: "quoteSentAt", label: "Fecha de envío", kind: "date" },
    { key: "materialCost", label: "Costo de material", kind: "number", step: "0.01" },
    { key: "fabricationCost", label: "Costo de fabricación", kind: "number", step: "0.01" },
    { key: "finishCost", label: "Costo de acabado", kind: "number", step: "0.01" },
    { key: "installationCost", label: "Costo de instalación", kind: "number", step: "0.01" },
    { key: "otherCost", label: "Otros costos", kind: "number", step: "0.01" },
    {
      key: "validityDays",
      label: "Validez de la cotización",
      kind: "select",
      options: [{ value: "15", label: "15 días" }, { value: "30", label: "30 días" }],
    },
    { key: "followupDay1", label: "Seguimiento día 1 realizado", kind: "boolean" },
    { key: "followupDay3", label: "Seguimiento día 3 realizado", kind: "boolean" },
    { key: "followupDay7", label: "Seguimiento día 7 realizado", kind: "boolean" },
  ],
  4: [
    { key: "approvalDate", label: "Fecha de aprobación", kind: "date" },
    { key: "contractSigned", label: "Contrato firmado", kind: "boolean" },
    { key: "lienNoticeSent", label: "Aviso lien enviado", kind: "boolean" },
    {
      key: "contractorTerms",
      label: "Términos para contratista",
      kind: "select",
      options: [
        { value: "net15", label: "Net 15" },
        { value: "net30", label: "Net 30" },
        { value: "deposit50", label: "Depósito 50%" },
      ],
    },
    { key: "contractorDocumentsSent", label: "Documentos de contratista enviados", kind: "boolean" },
    { key: "depositAmount", label: "Monto del depósito", kind: "number", step: "0.01" },
    {
      key: "paymentMethod",
      label: "Método de pago",
      kind: "select",
      options: [
        { value: "card", label: "Tarjeta" },
        { value: "ach", label: "ACH" },
        { value: "zelle", label: "Zelle" },
        { value: "check", label: "Cheque" },
        { value: "cash", label: "Efectivo" },
      ],
    },
  ],
  5: [
    { key: "shopDrawingApproved", label: "Dibujo de taller aprobado", kind: "boolean" },
    { key: "materialPurchased", label: "Material comprado", kind: "boolean" },
    { key: "qualityReview", label: "Revisión de calidad", kind: "boolean" },
    { key: "productionCompletionDate", label: "Fecha de terminación de producción", kind: "date" },
  ],
  6: [
    { key: "installationDate", label: "Fecha de instalación", kind: "date" },
    { key: "installerName", label: "Técnico responsable", kind: "text" },
    { key: "installationConfirmed", label: "Instalación confirmada con cliente", kind: "boolean" },
  ],
  7: [
    { key: "finalPhotosTaken", label: "Fotos finales tomadas", kind: "boolean" },
    { key: "customerTestPassed", label: "Prueba del cliente aprobada", kind: "boolean" },
    { key: "acceptanceSigned", label: "Conformidad firmada", kind: "boolean" },
    { key: "changeOrderAmount", label: "Monto de órdenes de cambio", kind: "number", step: "0.01" },
    { key: "installationNotes", label: "Notas de instalación", kind: "textarea" },
  ],
  8: [
    { key: "invoiceDate", label: "Fecha de factura", kind: "date" },
    { key: "lienWaiverSent", label: "Lien waiver enviado", kind: "boolean" },
  ],
  9: [
    { key: "amountPaid", label: "Monto pagado", kind: "number", step: "0.01" },
    { key: "paymentDate", label: "Fecha de pago", kind: "date" },
    { key: "warrantySent", label: "Recibo y garantía enviados", kind: "boolean" },
    { key: "reviewRequested", label: "Reseña solicitada", kind: "boolean" },
    { key: "offlineConversionUploaded", label: "Conversión offline de Google Ads cargada", kind: "boolean" },
  ],
};

function formatMoney(value: number | null | undefined) {
  if (value == null) return "—";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

export function QuoteSummary({ quote, workflow }: { quote: Quote; workflow: QuoteWorkflow }) {
  const details = [
    ["Fecha de solicitud", quote.createdAt ? new Date(quote.createdAt).toLocaleDateString("es-US") : "—"],
    ["Cliente", quote.customerName],
    ["Teléfono", quote.customerPhone || "—"],
    ["Correo", quote.customerEmail || "—"],
    ["Dirección", [quote.siteAddress, quote.city, quote.siteState, quote.zipCode].filter(Boolean).join(", ") || "—"],
    ["Tipo de cliente", quote.customerType || "—"],
    ["Trabajo", quote.projectType || "—"],
    ["Descripción", quote.notes || "—"],
    ["Estilo", quote.style || "—"],
    ["Material", quote.material || "—"],
    ["Acabado", quote.finish || "—"],
    ["Dimensiones", [quote.width ? `Ancho ${quote.width} ft` : null, quote.height ? `Alto ${quote.height} ft` : null, quote.sections ? `${quote.sections} secciones` : null].filter(Boolean).join(" · ") || "—"],
    ["Modalidad", quote.fulfillmentOption?.replaceAll("_", " ") || "—"],
    ["Canal", workflow.channel.replaceAll("_", " ")],
    ...(workflow.channel === "google_ads" && quote.gclid ? [["GCLID", quote.gclid]] : []),
  ];
  return (
    <section className="border border-border bg-card p-4" data-testid={`quote-summary-${quote.id}`}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Contacto y proyecto</p>
          <h2 className="mt-1 text-lg font-semibold">{quote.customerName}</h2>
        </div>
        <div className="text-right text-xs text-muted-foreground">
          <p>Etapa {workflow.stage} · {workflow.daysInStage} días</p>
          {workflow.quoteNumber && <p className="font-mono">{workflow.quoteNumber}</p>}
          {workflow.invoiceNumber && <p className="font-mono">{workflow.invoiceNumber}</p>}
        </div>
      </div>
      <dl className="grid grid-cols-1 gap-px border border-border bg-border sm:grid-cols-2 xl:grid-cols-4">
        {details.map(([label, value]) => (
          <div key={label} className="min-w-0 bg-background p-3" data-testid={`quote-detail-${label.toLowerCase().replaceAll(" ", "-")}-${quote.id}`}>
            <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</dt>
            <dd className="mt-1 break-words text-sm">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:max-w-md">
        <div className="border border-border p-3">
          <p className="text-xs font-semibold uppercase text-muted-foreground">Total cotización</p>
          <p className="mt-1 font-mono text-lg font-semibold">{formatMoney(workflow.quoteTotal)}</p>
        </div>
        <div className="border border-border p-3">
          <p className="text-xs font-semibold uppercase text-muted-foreground">Saldo calculado</p>
          <p className="mt-1 font-mono text-lg font-semibold">{formatMoney(workflow.balance)}</p>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Total y saldo se calculan en el servidor. Los campos de contacto y proyecto provienen de la cotización guardada.</p>
    </section>
  );
}

export function QuoteWorkflowStageFields({
  quote,
  workflow,
  stage,
  values,
  disabled,
  onChange,
  onBlur,
  onQuoteChange,
  onQuoteBlur,
}: {
  quote: Quote;
  workflow: QuoteWorkflow;
  stage: number;
  values: Record<string, unknown>;
  disabled: boolean;
  onChange: (key: string, value: unknown) => void;
  onBlur: () => void;
  onQuoteChange: (key: EditableQuoteField, value: unknown) => void;
  onQuoteBlur: () => void;
}) {
  const definitions = (fieldsByStage[stage] ?? []).filter((field) =>
    (field.key !== "manualChannel" || quote.pageSource === "admin-manual")
    && (field.key !== "offlineConversionUploaded" || workflow.channel === "google_ads")
    && (field.key !== "lienNoticeSent" || (quote.customerType === "homeowner" && workflow.quoteTotal > 2500))
    && (!["contractorTerms", "contractorDocumentsSent", "lienWaiverSent"].includes(field.key) || quote.customerType === "contractor")
    && (!["depositAmount", "paymentMethod"].includes(field.key) || quote.customerType !== "contractor"));

  return (
    <div className="space-y-4">
      <QuoteSummary quote={quote} workflow={workflow} />
      {stage === 0 && (
        <section className="border border-border bg-card p-4" data-testid={`quote-edit-lead-fields-${quote.id}`}>
          <h3 className="mb-3 text-sm font-semibold">Datos del lead y del proyecto</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {leadFields.map((field) => (
              <WorkflowField
                key={field.key}
                field={field}
                value={quote[field.key] ?? null}
                disabled={disabled}
                onChange={(_key, value) => onQuoteChange(field.key, value)}
                onBlur={onQuoteBlur}
              />
            ))}
          </div>
        </section>
      )}
      {definitions.length === 0 && stage === 0
        ? <p className="border border-border bg-card p-4 text-sm text-muted-foreground">El canal de origen se asignó automáticamente desde la fuente original.</p>
        : null}
      {definitions.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2" data-testid={`workflow-fields-stage-${stage}`}>
          {definitions.map((field) => (
          <WorkflowField key={field.key} field={field} value={values[field.key]} disabled={disabled} onChange={onChange} onBlur={onBlur} />
          ))}
        </div>
      )}
    </div>
  );
}

function WorkflowField({
  field,
  value,
  disabled,
  onChange,
  onBlur,
}: {
  field: FieldDefinition;
  value: unknown;
  disabled: boolean;
  onChange: (key: string, value: unknown) => void;
  onBlur: () => void;
}) {
  const testId = `workflow-field-${field.key}`;
  return (
    <div className="min-w-0 space-y-1.5" data-testid={`field-container-${field.key}`}>
      <label className="block text-xs font-semibold text-foreground" htmlFor={testId}>{field.label}</label>
      {field.kind === "textarea" ? (
        <Textarea id={testId} aria-label={field.label} data-testid={testId} value={typeof value === "string" ? value : ""} disabled={disabled} rows={3} onBlur={onBlur} onChange={(event) => onChange(field.key, event.target.value)} />
      ) : field.kind === "boolean" ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label={field.label} data-testid={testId}>
          {[
            { value: "unset", label: "Sin confirmar" },
            { value: "true", label: "Sí" },
            { value: "false", label: "No" },
          ].map((choice) => {
            const selected = choice.value === "unset" ? value == null : String(value) === choice.value;
            return (
              <Button
                key={choice.value}
                type="button"
                variant={selected ? "default" : "outline"}
                size="sm"
                disabled={disabled}
                aria-pressed={selected}
                data-testid={`${testId}-${choice.value}`}
                onBlur={onBlur}
                onClick={() => onChange(field.key, choice.value === "unset" ? null : choice.value === "true")}
              >
                {choice.label}
              </Button>
            );
          })}
        </div>
      ) : field.kind === "select" ? (
        <Select
          value={value == null || value === "" ? "__unset" : String(value)}
          disabled={disabled}
          onValueChange={(next) => {
            if (next === "__unset") onChange(field.key, null);
            else if (field.key === "validityDays") onChange(field.key, Number(next));
            else onChange(field.key, next);
          }}
        >
          <SelectTrigger id={testId} aria-label={field.label} data-testid={testId} onBlur={onBlur}>
            <SelectValue placeholder="Seleccionar" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__unset">Sin especificar</SelectItem>
            {field.options?.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
          </SelectContent>
        </Select>
      ) : (
        <Input
          id={testId}
          aria-label={field.label}
          data-testid={testId}
          type={field.kind === "number" ? "number" : field.kind}
          step={field.step}
          value={typeof value === "string" || typeof value === "number" ? value : ""}
          disabled={disabled}
          onBlur={onBlur}
          onChange={(event) => {
            const raw = event.target.value;
            const keepsEmptyString = ["customerName", "projectType"].includes(field.key);
            onChange(field.key, raw === "" && !keepsEmptyString ? null : field.kind === "number" && raw !== "" ? Number(raw) : raw);
          }}
        />
      )}
    </div>
  );
}
