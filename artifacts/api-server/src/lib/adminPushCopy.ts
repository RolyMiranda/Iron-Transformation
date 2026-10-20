export type AdminPushCopy = {
  title: string;
  body: string;
};

export function getAdminPushCopy(type: string): AdminPushCopy {
  if (type === "voice_call_lead") {
    return {
      title: "Lead de llamada · Laura",
      body: "Un cliente pidió seguimiento tras una llamada. Abre la sección Llamadas.",
    };
  }

  if (type.startsWith("voice_call_")) {
    return {
      title: "Llamada nueva · Laura",
      body: "Hay una llamada nueva para revisar. Abre la sección Llamadas.",
    };
  }

  if (type === "quote_created") {
    return {
      title: "Cotización nueva",
      body: "Llegó una solicitud de proyecto. Abre la sección Cotizaciones para revisarla.",
    };
  }

  if (type === "quote_abandoned") {
    return {
      title: "Seguimiento de cotización",
      body: "Hay una solicitud pendiente de seguimiento. Abre la sección Cotizaciones.",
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
      body: "Laura identificó un prospecto para revisar en el panel.",
    };
  }

  return {
    title: "Nueva actividad en Iron Transformation",
    body: "Hay una actualización pendiente en el panel administrativo.",
  };
}