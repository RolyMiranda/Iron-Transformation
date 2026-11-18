export type AdminPushCopy = {
  title: string;
  body: string;
};

/** A new saved event must not replace an earlier notification of the same type. */
export function getAdminPushTag(type: string, id?: number): string {
  return id === undefined ? `admin-${type}` : `admin-${type}-${id}`;
}

export function getAdminPushCopy(type: string): AdminPushCopy {
  if (type === "voice_call_lead") {
    return {
      title: "Cotización por llamada · Mía",
      body: "Mía registró una cotización durante una llamada. Abre Cotizaciones.",
    };
  }

  if (type.startsWith("voice_call_")) {
    return {
      title: "Llamada nueva · Mía",
      body: "Hay una llamada nueva para revisar. Abre la sección Llamadas.",
    };
  }

  if (type === "quote_created") {
    return {
      title: "Cotización recibida",
      body: "El cliente envió una solicitud de proyecto. Abre Cotizaciones para revisarla.",
    };
  }

  if (type === "quote_abandoned") {
    return {
      title: "Intento de cotización · sin enviar",
      body: "El cliente empezó el formulario, pero no completó el envío. Abre Cotizaciones.",
    };
  }

  if (type.startsWith("quote_")) {
    return {
      title: "Actualización de cotización",
      body: "Hay una actualización pendiente. Abre la sección Cotizaciones para revisarla.",
    };
  }

  if (type === "chat_lead") {
    return {
      title: "Prospecto nuevo",
      body: "Mía identificó un prospecto para revisar en el panel.",
    };
  }

  return {
    title: "Nueva actividad en Iron Transformation",
    body: "Hay una actualización pendiente en el panel administrativo.",
  };
}