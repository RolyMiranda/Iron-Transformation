import {randomUUID} from "node:crypto";
import {pool} from "@workspace/db";
import type {WholesaleVariant} from "./wholesaleRules";

export function wholesaleMerchantIssues(v:WholesaleVariant):string[] {
  return [
    !v.sku.trim()&&"SKU",
    !v.name.trim()&&"Nombre EN",
    !v.description.trim()&&"Descripción EN",
    !v.images.length&&"Imagen pública",
    !v.brand?.trim()&&"Marca",
    !v.material.trim()&&"Material",
    !v.dimensions.trim()&&"Dimensiones",
    !(v.weightOz>0)&&"Peso real",
    !v.prices.some(p=>p.packUnits===1&&p.minimumUnits===1&&p.amount>0)&&"Precio unitario base",
    v.identifierExists&&!v.gtin&&!v.mpn&&"GTIN real o MPN",
    !!v.gtin&&!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(v.gtin)&&"Formato GTIN",
  ].filter((x):x is string=>typeof x==="string");
}
export async function wholesaleDrafts():Promise<WholesaleVariant[]> {
  const {rows}=await pool.query("SELECT id,data,version FROM wholesale_catalog_drafts ORDER BY created_at,id");
  return rows.map(r=>({...r.data,id:r.id,version:r.version,storage:"draft",active:false,
    merchantIssues:wholesaleMerchantIssues(r.data as WholesaleVariant)}));
}
export async function saveWholesaleDraft(v:WholesaleVariant) {
  if(v.active)throw new Error("Los borradores se guardan sin publicar. Stripe y las compras siguen pausados.");
  for(const value of [v.brand||"",v.gtin||"",v.mpn||"",v.googleProductCategory||""])
    if(value.length>250)throw new Error("Revisa los datos de Merchant Center");
  if(v.gtin&&!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(v.gtin))throw new Error("GTIN inválido: usa el identificador real, no uno inventado");
  const id=v.id||`draft_${randomUUID()}`;
  const {merchantIssues:_issues,version:_version,storage:_storage,...content}=v;
  const data={...content,id,active:false,prices:v.prices.map(p=>({...p,id:p.id||`draftprice_${randomUUID()}`}))};
  if(v.id) {
    if(!Number.isInteger(v.version))throw new Error("La variante cambió; recarga antes de guardar");
    const result=await pool.query(`UPDATE wholesale_catalog_drafts SET sku=$1,data=$2,version=version+1,updated_at=NOW()
      WHERE id=$3 AND version=$4 RETURNING id`,[v.sku,JSON.stringify(data),id,v.version]);
    if(!result.rowCount)throw new Error("La variante cambió; recarga antes de guardar");
  } else await pool.query("INSERT INTO wholesale_catalog_drafts(id,sku,data) VALUES($1,$2,$3)",[id,v.sku,JSON.stringify(data)]);
  return id;
}
