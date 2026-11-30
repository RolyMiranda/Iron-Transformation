import type {WholesaleVariant} from "@workspace/api-client-react";
import {Alert,AlertTitle,AlertDescription} from "@workspace/iron-transformation-design-system/components/ui/alert";
import {Badge} from "@workspace/iron-transformation-design-system/components/ui/badge";
import {Button} from "@workspace/iron-transformation-design-system/components/ui/button";
import {Card,CardHeader,CardTitle,CardContent} from "@workspace/iron-transformation-design-system/components/ui/card";
import {Table,TableHeader,TableHead,TableBody,TableRow,TableCell} from "@workspace/iron-transformation-design-system/components/ui/table";
import {merchantPreparationCsv} from "@/lib/wholesalePreparation";
export default function MerchantPreparation({variants,onEdit}:{variants:WholesaleVariant[];onEdit:(v:WholesaleVariant)=>void}) {
  const complete=variants.filter(v=>v.merchantIssues?.length===0).length;
  const download=()=>{
    const url=URL.createObjectURL(new Blob([merchantPreparationCsv(variants)],{type:"text/csv;charset=utf-8"}));
    const a=document.createElement("a");a.href=url;a.download="ornamentos-preparacion-merchant.csv";a.click();URL.revokeObjectURL(url);
  };
  return <div className="flex flex-col gap-4" data-testid="merchant-preparation">
    <Alert><AlertTitle>Merchant Center: preparación habilitada, publicación pendiente</AlertTitle>
      <AlertDescription>Completa los datos aquí sin conectar Stripe. Los borradores no entran en el feed público ni se anuncian como comprables. La cuenta de Google, el dominio, la logística y las políticas deberán verificarse antes de enviarlos.</AlertDescription></Alert>
    <Card><CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
      <CardTitle>Catálogo para Google</CardTitle><Badge variant="secondary">{complete} de {variants.length} con datos de catálogo completos</Badge>
      <Button variant="outline" onClick={download} disabled={!variants.length} data-testid="button-merchant-csv">Descargar preparación CSV</Button>
    </CardHeader><CardContent className="overflow-x-auto">
      <p className="mb-4 text-sm text-muted-foreground">El archivo es una hoja de preparación, no un feed aprobado por Google. Tener datos completos no implica que el producto sea elegible mientras las ventas estén desactivadas.</p>
      <Table><TableHeader><TableRow><TableHead>Ornamento</TableHead><TableHead>Marca / identificadores</TableHead><TableHead>Datos pendientes</TableHead><TableHead>Publicación</TableHead><TableHead>Acción</TableHead></TableRow></TableHeader>
        <TableBody>{variants.map(v=><TableRow key={v.id}>
          <TableCell><strong>{v.name||v.nameEs}</strong><p className="font-mono text-xs">{v.sku}</p></TableCell>
          <TableCell>{v.brand||"Sin marca"}<p className="text-xs">{v.identifierExists?`GTIN: ${v.gtin||"—"} · MPN: ${v.mpn||"—"}`:"Sin identificadores de fabricante"}</p></TableCell>
          <TableCell>{v.merchantIssues?.length?<ul className="list-disc pl-4 text-xs">{v.merchantIssues.map(issue=><li key={issue}>{issue}</li>)}</ul>:"Datos preparados; falta habilitar la venta y validar requisitos de Google"}</TableCell>
          <TableCell><Badge variant="outline">No enviado a Google</Badge></TableCell>
          <TableCell><Button size="sm" variant="outline" onClick={()=>onEdit(v)}>Completar datos</Button></TableCell>
        </TableRow>)}</TableBody></Table>
      {!variants.length&&<p className="py-6 text-sm text-muted-foreground">Crea el primer borrador en Catálogo y precios. Aquí verás qué falta para preparar sus datos de Google.</p>}
      <Button variant="link" asChild><a href="https://merchants.google.com/" target="_blank" rel="noopener noreferrer">Abrir mi cuenta de Merchant Center</a></Button>
      <Button variant="link" asChild><a href="/api/merchant-center/feed.xml" target="_blank" rel="noopener noreferrer">Revisar el feed actual de la tienda</a></Button>
      <p className="text-xs text-muted-foreground">El feed existente solo incluye artículos de tienda que cumplen sus requisitos. Los borradores mayoristas están separados y no se envían a Google. Para registrar un feed usa la URL del sitio publicado, nunca la de desarrollo.</p>
    </CardContent></Card>
  </div>;
}
