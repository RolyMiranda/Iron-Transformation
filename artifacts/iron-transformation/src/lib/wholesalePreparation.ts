type PreparationVariant={
  sku:string;name:string;nameEs:string;description:string;descriptionEs:string;material:string;dimensions:string;
  weightOz:number;images:string[];brand?:string;gtin?:string;mpn?:string;identifierExists?:boolean;
  googleProductCategory?:string;merchantIssues?:string[];
  prices:{amount:number;packUnits:number;minimumUnits:number}[];
};
const cell=(v:unknown)=>`"${String(v??"").replace(/^[\u0000-\u0020\s]*[=+@-]/,m=>"'"+m).replaceAll('"','""')}"`;
export function merchantPreparationCsv(variants:PreparationVariant[]):string {
  const rows:unknown[][]=[["SKU","Nombre EN","Nombre ES","Descripción EN","Descripción ES","Marca","GTIN","MPN","identifier_exists","Categoría Google","Material","Dimensiones","Peso oz","Imágenes","Precios y packs USD","Datos pendientes","Estado"]];
  for(const v of variants)rows.push([v.sku,v.name,v.nameEs,v.description,v.descriptionEs,v.brand,
    v.identifierExists?v.gtin:"",v.identifierExists?v.mpn:"",v.identifierExists?"yes":"no",v.googleProductCategory,
    v.material,v.dimensions,v.weightOz,v.images.join(" | "),
    v.prices.map(p=>`${p.packUnits} pieza(s)/pack · mínimo ${p.minimumUnits} piezas · ${(p.amount/100).toFixed(2)} USD/pack`).join(" | "),
    v.merchantIssues?.join(" | "),"BORRADOR: no enviado a Google; ventas pendientes de activación y verificación"]);
  return "\uFEFF"+rows.map(row=>row.map(cell).join(",")).join("\r\n")+"\r\n";
}
