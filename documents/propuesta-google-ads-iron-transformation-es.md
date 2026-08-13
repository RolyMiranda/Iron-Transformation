# Propuesta de campañas de Google Ads
## Iron Transformation — captación de llamadas y acciones calificadas

**Documento estratégico en español · Agosto de 2026**  
**Sitio:** https://irontransformation.com  
**Teléfono principal:** +1 (813) 797-2316  
**Base operativa:** Clearwater, Florida · Servicio en todo Florida

> **Objetivo:** generar la mayor cantidad posible de conversaciones comerciales calificadas —principalmente llamadas— usando el HOME y las landing pages reales del proyecto, sin depender de afirmaciones no verificables ni de tráfico de baja intención.

## Resumen ejecutivo

La recomendación es comenzar con **Google Search**, no con una campaña amplia de Display o Performance Max. La persona que busca “custom iron gates near me”, “iron railings installer” o “custom iron doors Florida” ya expresa una necesidad comercial concreta y puede convertirse en una llamada.

La arquitectura debe separar la intención por **servicio**, **ciudad** y **marca**:

1. **Campañas de servicio:** portones, barandas, puertas y cercas. Envían a la landing específica correspondiente.
2. **Campañas locales:** consultas de herrería personalizada por ciudad. Envían a la landing `/services/{city}`.
3. **Campaña de marca:** protege las búsquedas de Iron Transformation y envía al HOME.
4. **Remarketing/PMax:** solo después de acumular conversiones reales y datos de calidad.

La métrica principal no será el CTR. Será el número de **llamadas calificadas**, la duración de las llamadas, los formularios enviados, los clics de SMS y la proporción de prospectos que realmente llegan a una visita o cotización.

## 1. Activos y rutas reales del proyecto

### Rutas recomendadas


| Intención de búsqueda | Landing recomendada | Uso |
|---|---|---|
| Marca / búsqueda general | https://irontransformation.com/ | HOME con CTA telefónico principal, portfolio y cobertura estatal. |
| Portones de hierro | https://irontransformation.com/gates | Landing específica de portones vehiculares y peatonales. |
| Cercas de hierro | https://irontransformation.com/fencing | Landing específica de cercas, perímetros y portones a juego. |
| Barandas de hierro | https://irontransformation.com/railings | Landing específica de escaleras, balcones, porches y terrazas. |
| Puertas de hierro | https://irontransformation.com/iron-doors | Landing específica de puertas de entrada sencillas y dobles. |
| Herrería personalizada por ciudad | https://irontransformation.com/services/{city} | Landing local genérica para consultas de ciudad + custom ironwork. |
| Cotización alternativa | https://irontransformation.com/quote | Usar como segundo camino, no como CTA principal de anuncios de llamada. |

### Ciudades configuradas

Las páginas locales existentes son: Clearwater, Tampa, St. Petersburg, Orlando, Jacksonville, Miami, Fort Lauderdale, Naples, Fort Myers, Sarasota, Lakeland, Gainesville, Ocala, Daytona Beach, Brandon, Wesley Chapel, New Port Richey, Riverview, Lutz, Land O Lakes y Sun City Center.

**Importante:** el proyecto tiene landing local por ciudad, pero no una ruta independiente para cada combinación ciudad + servicio. Por eso, las búsquedas muy específicas de servicio deben ir a `/gates`, `/fencing`, `/railings` o `/iron-doors`; las búsquedas genéricas de herrería por ciudad deben ir a `/services/{city}`.

## 2. Prioridad de conversiones

### Conversiones primarias

- **Llamada desde anuncio o call asset**, contando como calificada una conversación de al menos 60 segundos. Ajustar el umbral después de revisar llamadas reales.
- **Llamada desde el sitio** mediante los botones `tel:` del hero, header, footer, landing y barra móvil.
- **Formulario enviado** desde `/quote` o desde una landing de servicio.
- **Clic de SMS** para que el prospecto envíe fotos del proyecto.

### Conversiones secundarias

- Inicio del configurador de cotización.
- Visita a una landing de servicio.
- Visita al portfolio.
- Interacción con el botón de llamada, aunque no se complete la conexión.

La cuenta de Google Ads debe importar, cuando sea posible, una conversión posterior de **lead calificado**, visita agendada o cotización real. Optimizar solo para clics o formularios sin revisar la calidad puede aumentar el volumen y bajar el valor comercial.

## 3. Arquitectura propuesta de campañas


| Campaña | Objetivo | Landing | Participación inicial |
|---|---|---|---|
| SRCH \| FL \| Gates \| Calls | Llamadas de alta intención para portones. | /gates | 20% |
| SRCH \| FL \| Railings \| Calls | Llamadas de alta intención para barandas. | /railings | 15% |
| SRCH \| FL \| Iron Doors \| Calls | Llamadas de alta intención para puertas. | /iron-doors | 15% |
| SRCH \| FL \| Fencing \| Calls | Llamadas de alta intención para cercas. | /fencing | 10% |
| SRCH \| Local \| City Intent | Captar búsquedas genéricas por ciudad. | /services/{city} | 25% |
| SRCH \| Brand \| Iron Transformation | Proteger marca y convertir usuarios que ya conocen el negocio. | / | 10% |
| TEST \| Remarketing/PMax | Recuperar usuarios con intención demostrada. | / | 5% después de datos |

Si el presupuesto inicial es bajo, lanzar primero las cuatro campañas de servicio y la campaña local. La campaña de marca puede mantenerse con poco presupuesto; la campaña de remarketing/PMax no debe recibir presupuesto antes de tener suficientes conversiones reales.

### Campaña 1 — Search por servicio

**Propósito:** Separar la intención por tipo de trabajo y dirigirla a la landing más relevante.  
**Destino:** `Las cuatro landings de servicio`  
**Presupuesto inicial sugerido:** 60%


**Estructura:** un grupo de anuncios muy específico por servicio dentro de cada campaña. No mezclar “gates”, “railings”, “doors” y “fencing” en el mismo grupo porque el anuncio y la landing pierden relevancia.

**Palabras clave iniciales por intención:**

- Portones: `custom iron gates`, `wrought iron driveway gate`, `iron gate installation`, `custom driveway gate near me`.
- Barandas: `custom iron railings`, `wrought iron stair railing`, `iron balcony railing`, `custom railing installer`.
- Puertas: `custom iron entry doors`, `wrought iron front door`, `double iron entry doors`, `iron door installation`.
- Cercas: `custom iron fencing`, `ornamental iron fence`, `iron fence installation`, `custom perimeter fencing`.

Comenzar con concordancia exacta y de frase. Abrir concordancia amplia solo después de revisar términos de búsqueda, conversiones y calidad de llamadas.

### Campaña 2 — Search local por ciudad

**Propósito:** Captar personas que buscan herrería o metalwork en una ciudad concreta.  
**Destino:** `/services/{city}`  
**Presupuesto inicial sugerido:** 25%


**Lanzamiento en dos niveles:**

- **Nivel 1:** Clearwater, Tampa, St. Petersburg, Brandon, Riverview, Wesley Chapel, Sarasota, Orlando, Fort Lauderdale, Miami, Naples y Fort Myers.
- **Nivel 2:** Jacksonville, Lakeland, Gainesville, Ocala, Daytona Beach, New Port Richey, Lutz, Land O Lakes y Sun City Center.

Crear anuncios con el nombre de la ciudad escrito de forma explícita. Evitar insertar automáticamente una ciudad si la página o el texto no la soportan. Usar segmentación geográfica de **presencia**: personas que están físicamente en la zona, no personas que solo demostraron interés en ella.

### Campaña 3 — Marca

**Propósito:** Capturar demanda existente, evitar que otro anunciante intercepte la marca y generar llamadas baratas.  
**Destino:** `/`  
**Presupuesto inicial sugerido:** 10%


**Palabras clave:** `iron transformation`, `iron transformation clearwater`, `iron transformation phone`, `iron transformation gates`, más variaciones de marca reales encontradas en Search Terms.

El anuncio debe destacar el número, “free on-site visit” y “call the studio”. No usar la campaña de marca para ocultar problemas de calidad de las campañas de servicio.

### Campaña 4 — Remarketing/PMax de prueba

**Propósito:** Volver a contactar usuarios que vieron una landing, portfolio o iniciaron una cotización.  
**Destino:** `HOME o landing original`  
**Presupuesto inicial sugerido:** 5% después de datos


Activarlo únicamente cuando exista suficiente volumen de conversiones y audiencias con consentimiento válido. Usar mensajes de recordatorio como “Still planning your project?” y dirigir a la landing que corresponda al servicio visto. En Performance Max, subir activos propios y mantener señales claras de servicio, ciudad y llamada; no permitir que el sistema dependa solo de imágenes genéricas.

## 4. Configuración para maximizar llamadas

### Segmentación y horarios

- Ubicación: Florida, con prioridad por las ciudades y radios realmente atendidos. Usar la opción **presencia en la ubicación**, no “interés en la ubicación”.
- Campañas locales: separar Tampa Bay de otros mercados cuando haya suficiente volumen para controlar presupuesto.
- Horario de llamadas: lunes a viernes de 8:00 a. m. a 5:00 p. m. y sábados de 9:00 a. m. a 2:00 p. m., hora del Este.
- Fuera del horario: mantener solo anuncios que conduzcan a SMS o formulario si el equipo puede responder luego; apagar el call asset fuera del horario de atención.
- Dispositivos: priorizar móvil, pero no excluir desktop porque usuarios de viviendas, constructores y negocios pueden investigar desde computadora antes de llamar.
- Redes: comenzar con Search. Mantener Search Partners y Display fuera del lanzamiento hasta comprobar calidad.
- Idioma: inglés como campaña principal para la audiencia estadounidense. Crear una campaña española separada solo cuando exista volumen suficiente y el copy/atención en español estén preparados.

### Oferta y puja

1. Lanzamiento: **Maximize Conversions** cuando las conversiones estén correctamente configuradas; si no hay datos, utilizar una fase corta de tráfico controlado sin optimizar todavía por un CPA ficticio.
2. Después de acumular suficientes conversiones calificadas: probar **tCPA** basado en el costo real por lead calificado, no en el costo por clic.
3. No cambiar pujas, ubicaciones y copies todos los días. Revisar semanalmente y dejar que cada fase de aprendizaje tenga suficiente volumen.

## 5. Banco de anuncios RSA

Los anuncios se publican principalmente en inglés porque el público objetivo en Florida es mayoritariamente estadounidense; el documento y la estrategia están en español. Cada RSA debe usar hasta 15 titulares y 4 descripciones, respetando los límites de Google Ads: **30 caracteres por titular y 90 por descripción**. Los conteos siguientes fueron validados automáticamente.

### RSA — Portones de hierro → `/gates`


#### Portones de hierro

**Titulares:**


- `Custom Iron Gates` (17)

- `Driveway Gates in Florida` (25)

- `Iron Gates Made to Measure` (26)

- `Security With Character` (23)

- `Gate Design and Installation` (28)

- `Call for a Free Estimate` (24)

- `Free On-Site Gate Visit` (23)

- `Handcrafted in Clearwater` (25)

- `Built for Florida Homes` (23)

- `Iron Gate Fabrication` (21)

- `Made for Your Property` (22)

- `Call Iron Transformation` (24)

- `Licensed & Insured` (18)

- `Automatic Gate Options` (22)

- `No Deposit or Commitment` (24)


**Descripciones:**


- `Custom driveway and pedestrian gates measured for your property. Call for a free visit.` (87)

- `Design, fabrication and installation in one Florida studio. Talk with our team today.` (85)

- `Protect your entrance without losing its character. Bring a photo or call now.` (78)

- `Clear next steps, no deposit and no commitment. Serving Florida homes and businesses.` (85)



#### Barandas de hierro

**Titulares:**


- `Custom Iron Railings` (20)

- `Interior Iron Stair Railings` (28)

- `Exterior Railings in Florida` (28)

- `Railings Made to Fit` (20)

- `Free On-Site Estimate` (21)

- `Call Iron Transformation` (24)

- `Hand-Finished Railings` (22)

- `Stair & Balcony Railings` (24)

- `Built for Florida Homes` (23)

- `Made for Daily Use` (18)

- `Iron Railing Design` (19)

- `Clearwater Ironwork Studio` (26)

- `Licensed & Insured` (18)

- `No Deposit or Commitment` (24)

- `Call for a Free Estimate` (24)


**Descripciones:**


- `Custom stair, balcony and porch railings designed around your space. Call today.` (80)

- `Hand-finished railings for interior and exterior Florida homes. Free site visit.` (80)

- `We measure, design, fabricate and install. Talk with the studio about your project.` (83)

- `Bring a photo or idea. Get a clear next step with no deposit or commitment.` (75)



#### Puertas de hierro

**Titulares:**


- `Custom Iron Entry Doors` (23)

- `Iron Front Doors in Florida` (27)

- `Make the Entrance` (17)

- `Double Iron Entry Doors` (23)

- `Doors Made to Measure` (21)

- `Free On-Site Estimate` (21)

- `Call Iron Transformation` (24)

- `Handcrafted Iron Doors` (22)

- `Built for Florida Homes` (23)

- `Glass Options Available` (23)

- `One Studio, Full Process` (24)

- `Clearwater Ironwork Studio` (26)

- `Licensed & Insured` (18)

- `No Deposit or Commitment` (24)

- `Call for a Free Estimate` (24)


**Descripciones:**


- `Statement iron entry doors designed around your opening. Call for a free visit.` (79)

- `Fabrication, finishing and installation from one Florida studio. Talk with our team.` (84)

- `Add security and character to your entrance. Bring a photo or call today.` (73)

- `Get a clear next step for your home or business. No deposit or commitment.` (74)



#### Cercas de hierro

**Titulares:**


- `Custom Iron Fencing` (19)

- `Ornamental Iron Fences` (22)

- `Fences Made to Measure` (22)

- `Florida Iron Fence Install` (26)

- `Matching Gates Available` (24)

- `Free On-Site Estimate` (21)

- `Call Iron Transformation` (24)

- `Handcrafted in Clearwater` (25)

- `Built for Florida Weather` (25)

- `Fences With Character` (21)

- `Custom Perimeter Fencing` (24)

- `One Studio, Full Process` (24)

- `Licensed & Insured` (18)

- `No Deposit or Commitment` (24)

- `Call for a Free Estimate` (24)


**Descripciones:**


- `Custom iron fencing measured for your property. Call today for a free site visit.` (81)

- `Design, fabrication and installation for Florida homes and businesses.` (70)

- `Add security and a finished architectural edge without losing the view.` (71)

- `Matching pedestrian or driveway gates available. No deposit or commitment.` (74)



### RSA — Local por ciudad → `/services/{city}`

Reemplazar `{city}` por la ciudad del grupo de anuncios.

**Titulares:**


- `Custom Ironwork in {city}` (29) con la ciudad reemplazada

- `Ironwork Near {city}` (24) con la ciudad reemplazada

- `Call Your Florida Studio` (24) con la ciudad reemplazada

- `Free On-Site Estimate` (21) con la ciudad reemplazada

- `Custom Gates and Railings` (25) con la ciudad reemplazada

- `Made for Your Property` (22) con la ciudad reemplazada

- `Serving {city} Homes` (24) con la ciudad reemplazada

- `Call for a Free Estimate` (24) con la ciudad reemplazada

- `Handcrafted in Florida` (22) con la ciudad reemplazada

- `Licensed & Insured` (18) con la ciudad reemplazada

- `Talk to the Studio` (18) con la ciudad reemplazada

- `No Deposit or Commitment` (24) con la ciudad reemplazada


**Descripciones:**


- `Custom gates, railings, doors and fences for {city}. Call for a free on-site visit.` → ejemplo: `Custom gates, railings, doors and fences for Clearwater. Call for a free on-site visit.` (87)

- `Iron Transformation serves {city} with measured design, fabrication and installation.` → ejemplo: `Iron Transformation serves Clearwater with measured design, fabrication and installation.` (89)

- `Bring a photo or idea. Talk with our Florida studio about the right next step.` → ejemplo: `Bring a photo or idea. Talk with our Florida studio about the right next step.` (78)

- `Clear guidance for your property with no deposit and no commitment to get started.` → ejemplo: `Clear guidance for your property with no deposit and no commitment to get started.` (82)


### RSA — Marca → `/`


**Titulares:**


- `Iron Transformation` (19)

- `Ironwork in Clearwater` (22)

- `Call Iron Transformation` (24)

- `Custom Ironwork in Florida` (26)

- `Free On-Site Estimate` (21)

- `Gates, Doors and Railings` (25)

- `Talk to the Studio` (18)

- `Handcrafted in Florida` (22)

- `Licensed & Insured` (18)

- `No Deposit or Commitment` (24)


**Descripciones:**


- `Visit the Iron Transformation studio for custom gates, railings, doors and fencing.` (83)

- `Call today to discuss your project and schedule a free on-site visit.` (69)

- `Clearwater-based craftsmanship serving homes and businesses across Florida.` (75)

- `Explore real work, then call or request a free visit with no commitment.` (72)


**Variantes españolas para prueba separada:** “Portones de hierro a medida”, “Llama para una visita gratis”, “Barandas hechas para tu espacio”, “Puertas de hierro personalizadas” y “Cercas de hierro en Florida”. No mezclar automáticamente idiomas dentro del mismo grupo si la experiencia de la landing no coincide.

## 6. Extensiones y acciones que deben activarse

- **Call asset:** teléfono `+1 (813) 797-2316`, solo durante el horario en que el equipo pueda contestar.
- **Location asset:** usar únicamente una ubicación pública y consistente con el perfil comercial; no exponer direcciones residenciales privadas.
- **Sitelinks:** Custom Iron Gates → `/gates`; Custom Railings → `/railings`; Iron Entry Doors → `/iron-doors`; Custom Fencing → `/fencing`; Portfolio → `/portfolio`.
- **Callouts:** Free On-Site Visit, No Deposit, Licensed & Insured, Serving Florida, One Studio Process.
- **Structured snippets:** Services: Gates, Railings, Entry Doors, Fencing, Architectural Metalwork.
- **Lead form asset:** probarlo solo como alternativa, manteniendo llamada y landing como caminos principales.

Las extensiones deben llevar a acciones reales. No usar cifras, rankings, reseñas o premios que no estén publicados y verificables en el sitio.

## 7. Palabras clave negativas

Crear una lista compartida inicial y ampliarla cada semana con el informe de términos de búsqueda:

`jobs`, `job`, `career`, `salary`, `apprenticeship`, `school`, `class`, `course`, `training`, `DIY`, `how to`, `plans`, `blueprint`, `kit`, `used`, `scrap`, `wholesale`, `parts`, `hinges only`, `home depot`, `lowes`, `amazon`, `free plans`, `welding jobs`, `metalworking class`.

Revisar antes de aplicar negativas como `repair`, `maintenance`, `cheap`, `aluminum` o `wood`, porque podrían representar oportunidades o servicios que el negocio sí quiera atender. Nunca bloquear términos solo porque tengan CTR bajo; bloquearlos cuando demuestren intención irrelevante o llamadas no calificadas.

## 8. Medición de llamadas, SMS y leads

### Implementación mínima

1. Crear una conversión de Google Ads para llamadas desde anuncios con duración mínima de 60 segundos.
2. Crear otra para llamadas desde el sitio, diferenciando HOME, landing de servicio y landing local.
3. Importar `quote_submitted` como conversión de formulario.
4. Registrar `sms_click` como conversión secundaria o primaria según la capacidad del equipo para responder mensajes.
5. Conservar UTMs en cada anuncio, por ejemplo:

```text
utm_source=google
utm_medium=cpc
utm_campaign=srch-fl-gates-calls
utm_content=rsa-a1
utm_term={keyword}
```

6. Comparar los eventos del proyecto (`phone_click`, `sms_click`, `quote_submitted`) con las conversiones de Google Ads para detectar diferencias.
7. Registrar en administración si el lead fue: no contestado, no calificado, visita agendada, cotizado, ganado o perdido.
8. A medio plazo, importar conversiones offline de **lead calificado**, **visita realizada** y **proyecto ganado** para que Google optimice por valor real.

### KPI semanal

- Llamadas calificadas.
- Porcentaje de llamadas contestadas.
- Duración media y distribución de duración.
- Costo por llamada calificada.
- Formularios enviados y costo por lead.
- Clics de SMS y porcentaje respondido.
- Visitas agendadas por campaña, servicio y ciudad.
- Tasa de lead calificado por campaña.
- Costo por oportunidad real, no solo costo por conversión automática.

## 9. Presupuesto inicial orientativo

Sin un presupuesto mensual definido, usar porcentajes. Ejemplo con **$3,000 USD/mes** —aproximadamente $100/día—:


| Bloque | Porcentaje | Ejemplo mensual | Ejemplo diario |
|---|---|---|---|
| Search por servicio | 60% | $1,800 | $60 |
| Search local por ciudad | 25% | $750 | $25 |
| Marca | 10% | $300 | $10 |
| Prueba remarketing/PMax | 5% | $150 | $5 |

Si el presupuesto es inferior a $1,500/mes, eliminar temporalmente la prueba de PMax/remarketing y concentrarse en los servicios con mayor margen y mayor capacidad de atención telefónica. La distribución final debe seguir el costo por lead calificado, no una división fija para siempre.

## 10. Plan de lanzamiento de 30 días

### Días 1–3: preparación

- Confirmar teléfono, horarios, áreas atendidas y páginas finales.
- Crear conversiones de llamadas, formularios y SMS.
- Verificar que cada landing abra correctamente en móvil.
- Probar todos los `tel:` y `sms:` desde iPhone y Android.
- Configurar UTMs y conexión con GA4/Google Ads.

### Días 4–10: lanzamiento controlado

- Activar campañas de servicio, local y marca.
- Revisar términos de búsqueda y llamadas todos los días.
- Añadir negativas irrelevantes sin pausar por CTR bajo todavía.
- Confirmar que el call asset solo aparece cuando hay personal disponible.

### Días 11–21: optimización por intención

- Pausar keywords que generen tráfico irrelevante o llamadas no calificadas.
- Aumentar presupuesto en servicio/ciudad con mejores llamadas calificadas.
- Probar dos variantes de mensaje: “Free On-Site Visit” frente a “Call for a Free Estimate”.
- Revisar si el HOME recibe tráfico demasiado general y mover búsquedas a landings específicas.

### Días 22–30: calidad y escala

- Importar estados de lead desde administración.
- Ajustar pujas por costo de lead calificado.
- Decidir qué ciudades pasan del Nivel 2 al Nivel 1.
- Preparar remarketing solo si existe volumen y consentimiento válido.

## 11. Reglas de calidad y cumplimiento

- No usar rankings inventados, Local Pack falso, publicaciones falsas de Google Business Profile ni referencias a Semrush.
- No prometer “el precio más bajo”, tiempos garantizados o resultados que el sitio no respalde.
- No mostrar direcciones residenciales exactas de clientes; usar ciudad, área y cobertura pública.
- No usar “free” para un servicio distinto de la visita/estimación que realmente sea gratuita.
- Mantener el mensaje “No deposit · No commitment” solo donde aplique a proyectos cotizados después de la visita.
- Si se usa una llamada grabada, contestador o número de reenvío de Google, comprobar el aviso legal y la disponibilidad del equipo.
- El texto del anuncio, la landing y la experiencia de llamada deben coincidir: servicio, ciudad, precio/estimación y siguiente paso.

## Recomendación final

Lanzar primero Search por **servicio + llamada**, con `/gates`, `/railings`, `/iron-doors` y `/fencing` como destinos principales. Añadir Search local con `/services/{city}` para capturar la intención geográfica y mantener el HOME para marca y búsquedas generales. La ventaja competitiva no será prometer más que otros, sino responder rápido, mostrar trabajo real y convertir cada clic en una conversación clara con el estudio.

**Próxima decisión operativa:** definir el presupuesto mensual, confirmar las ciudades prioritarias y elegir el umbral de llamada calificada —recomendación inicial: 60 segundos— antes de activar la cuenta.


# ANEXO OPERATIVO — CAMPAÑAS DESARROLLADAS PARA CARGAR EN GOOGLE ADS

Este anexo convierte la propuesta en una estructura de implementación. Los nombres de campaña, grupos, keywords y URLs están pensados para una cuenta de Search orientada a llamadas. Los porcentajes usan como ejemplo un presupuesto de $3,000 USD/mes; ajustar importes sin cambiar la lógica de separación por intención.

## Estándares de carga para todas las campañas Search

| Campo | Configuración recomendada |
|---|---|
| Tipo | Search estándar con Responsive Search Ads (RSA). |
| Redes | Google Search únicamente al inicio; Search Partners y Display desactivados durante la validación. |
| Ubicación | Florida con prioridad por áreas atendidas; opción de presencia física en la ubicación. |
| Idioma | Inglés como campaña principal; español en campañas separadas cuando haya volumen. |
| Horario | Lun–Vie 8:00–17:00 ET y sábados 9:00–14:00 ET para call assets. |
| Puja | Maximize Conversions con conversiones configuradas; tCPA solo después de suficientes leads calificados. |
| Anuncio | Hasta 15 titulares de máximo 30 caracteres y 4 descripciones de máximo 90 caracteres. |
| Landing | Una URL final por intención; evitar enviar todos los servicios al HOME. |
| Seguimiento | Call asset, llamadas web, quote_submitted, sms_click y conversiones offline de calidad. |
| URL suffix | utm_source=google&utm_medium=cpc&utm_campaign={campaignid}&utm_content={creative}&utm_term={keyword} |
**Regla de concordancia:** cargar primero exacta y frase. Añadir amplia solo después de revisar términos de búsqueda y llamadas. En las tablas, `[keyword]` significa concordancia exacta y `"keyword"` concordancia de frase. Las negativas se cargan como lista inicial y se amplían semanalmente.

## Campaña 1 — SRCH | FL | Gates | Calls

**Servicio:** Portones de hierro
**Objetivo:** Llamadas de personas que buscan portones vehiculares o peatonales a medida.
**URL final:** `https://irontransformation.com/gates`
**Presupuesto inicial:** 20% · $20/día si el presupuesto es $3,000/mes
**Conversión primaria:** llamada de 60+ segundos desde anuncio o sitio.
**Conversiones secundarias:** `quote_submitted`, `sms_click`, inicio de cotización.

### Configuración

| Ajuste | Valor |
|---|---|
| Campaña | SRCH \| FL \| Gates \| Calls |
| Tipo | Search · llamadas y formularios |
| Ubicación | Florida; priorizar mercados con capacidad real de atención |
| Horario | Lun–Vie 8:00–17:00 ET; sábado 9:00–14:00 ET |
| Dispositivos | Móvil prioritario; mantener desktop para investigación |
| Puja | Maximize Conversions; tCPA después de datos de calidad |
| URL | https://irontransformation.com/gates |
| Call asset | +1 (813) 797-2316 |
| Extensiones | Call asset + sitelinks Railings, Iron Doors, Fencing, Portfolio + callouts Free On-Site Visit, No Deposit, Licensed & Insured. |

### Grupos de anuncios y keywords positivas

| Grupo de anuncios | Keywords iniciales |
|---|---|
| Custom Gates | [custom iron gates]<br>"custom iron gates"<br>[custom gate installer]<br>"custom gate company" |
| Driveway Gates | [wrought iron driveway gate]<br>"custom driveway gate"<br>[iron driveway gate installer]<br>"driveway gate company" |
| Pedestrian & Security Gates | [iron pedestrian gate]<br>"custom security gate"<br>[wrought iron entry gate]<br>"iron property gate" |
| Automatic Gate Options | [automatic iron gate]<br>"automated driveway gate"<br>[iron gate automation]<br>"custom electric gate" |
### Keywords negativas de esta campaña

**Lista compartida:**

- `jobs`
- `job`
- `career`
- `careers`
- `salary`
- `apprenticeship`
- `school`
- `class`
- `course`
- `training`
- `DIY`
- `how to`
- `plans`
- `blueprint`
- `kit`
- `used`
- `scrap`
- `wholesale`
- `parts`
- `hinges only`
- `home depot`
- `lowes`
- `amazon`
- `welding jobs`
- `metalworking class`
- `free plans`
- `pdf`
- `tutorial`
- `youtube`

**Negativas específicas para evitar solapamiento o tráfico equivocado:**

- `railings`
- `railing`
- `doors`
- `door`
- `fence`
- `fencing`
- `chain link`
- `wood gate`
- `aluminum gate`
- `gate plans`

### Anuncios y assets

- Cargar la RSA de **Portones de hierro** incluida en el banco de anuncios del documento principal: 15 titulares y 4 descripciones.
- Priorizar titulares con `Call for a Free Estimate`, `Free On-Site Visit`, `Licensed & Insured` y el servicio exacto.
- Call asset: `+1 (813) 797-2316` durante horario contestable.
- Sitelinks: las otras tres páginas de servicio, `/portfolio` y `/quote`.
- Callouts: `Free On-Site Visit`, `No Deposit`, `Licensed & Insured`, `Serving Florida`.
- Structured snippets: categorías o tipos del servicio, sin inventar estilos o certificaciones.

**Control de calidad:** revisar que cada búsqueda específica de portones de hierro aterrice en `/gates`, que el teléfono funcione desde móvil y que la llamada se registre en Google Ads y en la analítica del proyecto.

**Nota:** Usar la RSA de Portones de hierro del banco de anuncios. Mantener el CTA principal como Call for a Free Estimate. Las búsquedas con “repair” no se bloquean hasta confirmar que el negocio no las atiende.

## Campaña 2 — SRCH | FL | Railings | Calls

**Servicio:** Barandas de hierro
**Objetivo:** Llamadas de propietarios, constructores y negocios que necesitan barandas interiores o exteriores.
**URL final:** `https://irontransformation.com/railings`
**Presupuesto inicial:** 15% · $15/día si el presupuesto es $3,000/mes
**Conversión primaria:** llamada de 60+ segundos desde anuncio o sitio.
**Conversiones secundarias:** `quote_submitted`, `sms_click`, inicio de cotización.

### Configuración

| Ajuste | Valor |
|---|---|
| Campaña | SRCH \| FL \| Railings \| Calls |
| Tipo | Search · llamadas y formularios |
| Ubicación | Florida; priorizar mercados con capacidad real de atención |
| Horario | Lun–Vie 8:00–17:00 ET; sábado 9:00–14:00 ET |
| Dispositivos | Móvil prioritario; mantener desktop para investigación |
| Puja | Maximize Conversions; tCPA después de datos de calidad |
| URL | https://irontransformation.com/railings |
| Call asset | +1 (813) 797-2316 |
| Extensiones | Call asset + sitelinks Gates, Iron Doors, Fencing, Portfolio + structured snippet Services: Stair, Balcony, Porch, Commercial. |

### Grupos de anuncios y keywords positivas

| Grupo de anuncios | Keywords iniciales |
|---|---|
| Custom Railings | [custom iron railings]<br>"custom iron railings"<br>[custom railing installer]<br>"iron railing company" |
| Stair Railings | [wrought iron stair railing]<br>"iron stair railing installer"<br>[custom interior railing]<br>"stair railing company" |
| Balcony & Porch Railings | [iron balcony railing]<br>"custom porch railing"<br>[wrought iron balcony railing]<br>"exterior iron railing" |
| Commercial Railings | [commercial iron railing]<br>"commercial stair railing"<br>[metal handrail installer]<br>"custom railing contractor" |
### Keywords negativas de esta campaña

**Lista compartida:**

- `jobs`
- `job`
- `career`
- `careers`
- `salary`
- `apprenticeship`
- `school`
- `class`
- `course`
- `training`
- `DIY`
- `how to`
- `plans`
- `blueprint`
- `kit`
- `used`
- `scrap`
- `wholesale`
- `parts`
- `hinges only`
- `home depot`
- `lowes`
- `amazon`
- `welding jobs`
- `metalworking class`
- `free plans`
- `pdf`
- `tutorial`
- `youtube`

**Negativas específicas para evitar solapamiento o tráfico equivocado:**

- `gates`
- `gate`
- `doors`
- `door`
- `fence`
- `fencing`
- `stair runner`
- `wood railing`
- `cable railing`
- `glass railing kit`

### Anuncios y assets

- Cargar la RSA de **Barandas de hierro** incluida en el banco de anuncios del documento principal: 15 titulares y 4 descripciones.
- Priorizar titulares con `Call for a Free Estimate`, `Free On-Site Visit`, `Licensed & Insured` y el servicio exacto.
- Call asset: `+1 (813) 797-2316` durante horario contestable.
- Sitelinks: las otras tres páginas de servicio, `/portfolio` y `/quote`.
- Callouts: `Free On-Site Visit`, `No Deposit`, `Licensed & Insured`, `Serving Florida`.
- Structured snippets: categorías o tipos del servicio, sin inventar estilos o certificaciones.

**Control de calidad:** revisar que cada búsqueda específica de barandas de hierro aterrice en `/railings`, que el teléfono funcione desde móvil y que la llamada se registre en Google Ads y en la analítica del proyecto.

**Nota:** Usar la RSA de Barandas de hierro. Separar interior, exterior y comercial para adaptar el texto y revisar qué tipo de lead genera mejores llamadas.

## Campaña 3 — SRCH | FL | Iron Doors | Calls

**Servicio:** Puertas de hierro
**Objetivo:** Llamadas de propietarios y negocios interesados en puertas de entrada de hierro sencillas o dobles.
**URL final:** `https://irontransformation.com/iron-doors`
**Presupuesto inicial:** 15% · $15/día si el presupuesto es $3,000/mes
**Conversión primaria:** llamada de 60+ segundos desde anuncio o sitio.
**Conversiones secundarias:** `quote_submitted`, `sms_click`, inicio de cotización.

### Configuración

| Ajuste | Valor |
|---|---|
| Campaña | SRCH \| FL \| Iron Doors \| Calls |
| Tipo | Search · llamadas y formularios |
| Ubicación | Florida; priorizar mercados con capacidad real de atención |
| Horario | Lun–Vie 8:00–17:00 ET; sábado 9:00–14:00 ET |
| Dispositivos | Móvil prioritario; mantener desktop para investigación |
| Puja | Maximize Conversions; tCPA después de datos de calidad |
| URL | https://irontransformation.com/iron-doors |
| Call asset | +1 (813) 797-2316 |
| Extensiones | Call asset + sitelinks Gates, Railings, Fencing, Portfolio + callouts Statement Entrance, Free On-Site Visit, No Deposit. |

### Grupos de anuncios y keywords positivas

| Grupo de anuncios | Keywords iniciales |
|---|---|
| Custom Entry Doors | [custom iron entry doors]<br>"custom iron entry door"<br>[iron front door company]<br>"custom iron door installer" |
| Wrought Iron Front Doors | [wrought iron front door]<br>"wrought iron exterior door"<br>[iron front entrance door]<br>"custom wrought iron door" |
| Double & Arched Doors | [double iron entry doors]<br>"double wrought iron doors"<br>[arched iron front door]<br>"custom double entry door" |
| Door Installation | [iron door installation]<br>"iron entry door installation"<br>[iron door replacement]<br>"iron door contractor" |
### Keywords negativas de esta campaña

**Lista compartida:**

- `jobs`
- `job`
- `career`
- `careers`
- `salary`
- `apprenticeship`
- `school`
- `class`
- `course`
- `training`
- `DIY`
- `how to`
- `plans`
- `blueprint`
- `kit`
- `used`
- `scrap`
- `wholesale`
- `parts`
- `hinges only`
- `home depot`
- `lowes`
- `amazon`
- `welding jobs`
- `metalworking class`
- `free plans`
- `pdf`
- `tutorial`
- `youtube`

**Negativas específicas para evitar solapamiento o tráfico equivocado:**

- `gates`
- `gate`
- `railings`
- `railing`
- `fence`
- `fencing`
- `door knob`
- `door hardware`
- `replacement glass`
- `interior wood door`

### Anuncios y assets

- Cargar la RSA de **Puertas de hierro** incluida en el banco de anuncios del documento principal: 15 titulares y 4 descripciones.
- Priorizar titulares con `Call for a Free Estimate`, `Free On-Site Visit`, `Licensed & Insured` y el servicio exacto.
- Call asset: `+1 (813) 797-2316` durante horario contestable.
- Sitelinks: las otras tres páginas de servicio, `/portfolio` y `/quote`.
- Callouts: `Free On-Site Visit`, `No Deposit`, `Licensed & Insured`, `Serving Florida`.
- Structured snippets: categorías o tipos del servicio, sin inventar estilos o certificaciones.

**Control de calidad:** revisar que cada búsqueda específica de puertas de hierro aterrice en `/iron-doors`, que el teléfono funcione desde móvil y que la llamada se registre en Google Ads y en la analítica del proyecto.

**Nota:** Usar la RSA de Puertas de hierro. No prometer eficiencia energética, seguridad certificada o precio fijo si no existe una especificación verificable para cada proyecto.

## Campaña 4 — SRCH | FL | Fencing | Calls

**Servicio:** Cercas de hierro
**Objetivo:** Llamadas para cercas ornamentales, perímetros y sistemas de cerca con portones a juego.
**URL final:** `https://irontransformation.com/fencing`
**Presupuesto inicial:** 10% · $10/día si el presupuesto es $3,000/mes
**Conversión primaria:** llamada de 60+ segundos desde anuncio o sitio.
**Conversiones secundarias:** `quote_submitted`, `sms_click`, inicio de cotización.

### Configuración

| Ajuste | Valor |
|---|---|
| Campaña | SRCH \| FL \| Fencing \| Calls |
| Tipo | Search · llamadas y formularios |
| Ubicación | Florida; priorizar mercados con capacidad real de atención |
| Horario | Lun–Vie 8:00–17:00 ET; sábado 9:00–14:00 ET |
| Dispositivos | Móvil prioritario; mantener desktop para investigación |
| Puja | Maximize Conversions; tCPA después de datos de calidad |
| URL | https://irontransformation.com/fencing |
| Call asset | +1 (813) 797-2316 |
| Extensiones | Call asset + sitelinks Gates, Railings, Iron Doors, Portfolio + structured snippet Styles: Ornamental, Modern, Classic, Custom. |

### Grupos de anuncios y keywords positivas

| Grupo de anuncios | Keywords iniciales |
|---|---|
| Custom Iron Fencing | [custom iron fencing]<br>"custom iron fence"<br>[iron fence contractor]<br>"custom metal fence company" |
| Ornamental Iron Fence | [ornamental iron fence]<br>"ornamental metal fencing"<br>[decorative iron fence]<br>"wrought iron fence installer" |
| Perimeter & Estate Fencing | [custom perimeter fencing]<br>"estate iron fence"<br>[iron property fence]<br>"residential iron fencing" |
| Fence With Matching Gates | [iron fence and gate]<br>"matching iron fence gate"<br>[custom fence gate system]<br>"driveway gate and fence" |
### Keywords negativas de esta campaña

**Lista compartida:**

- `jobs`
- `job`
- `career`
- `careers`
- `salary`
- `apprenticeship`
- `school`
- `class`
- `course`
- `training`
- `DIY`
- `how to`
- `plans`
- `blueprint`
- `kit`
- `used`
- `scrap`
- `wholesale`
- `parts`
- `hinges only`
- `home depot`
- `lowes`
- `amazon`
- `welding jobs`
- `metalworking class`
- `free plans`
- `pdf`
- `tutorial`
- `youtube`

**Negativas específicas para evitar solapamiento o tráfico equivocado:**

- `gates`
- `gate installer`
- `railings`
- `railing`
- `doors`
- `door`
- `chain link`
- `vinyl fence`
- `wood fence`
- `temporary fence`
- `pool fence kit`

### Anuncios y assets

- Cargar la RSA de **Cercas de hierro** incluida en el banco de anuncios del documento principal: 15 titulares y 4 descripciones.
- Priorizar titulares con `Call for a Free Estimate`, `Free On-Site Visit`, `Licensed & Insured` y el servicio exacto.
- Call asset: `+1 (813) 797-2316` durante horario contestable.
- Sitelinks: las otras tres páginas de servicio, `/portfolio` y `/quote`.
- Callouts: `Free On-Site Visit`, `No Deposit`, `Licensed & Insured`, `Serving Florida`.
- Structured snippets: categorías o tipos del servicio, sin inventar estilos o certificaciones.

**Control de calidad:** revisar que cada búsqueda específica de cercas de hierro aterrice en `/fencing`, que el teléfono funcione desde móvil y que la llamada se registre en Google Ads y en la analítica del proyecto.

**Nota:** Usar la RSA de Cercas de hierro. Mantener “matching gates available” como complemento y no como promesa de automatización incluida.

## Campaña 5 — SRCH | Local | City Intent

**Objetivo:** captar búsquedas genéricas de herrería personalizada por ciudad y convertirlas en llamadas.
**URL final:** `/services/{city}`
**Presupuesto inicial:** 25% — $25/día en el ejemplo de $3,000/mes.
**Conversión primaria:** llamada de 60+ segundos.
**Estructura:** una campaña con un grupo de anuncios por ciudad; iniciar con Nivel 1 y activar Nivel 2 cuando el presupuesto y la calidad lo permitan.

### Grupos de anuncios por ciudad

Cada fila es un grupo separado. Sustituir `{city}` en las keywords por el nombre real de la ciudad y usar la URL indicada.

| Grupo / ciudad | URL final | Keywords positivas iniciales |
|---|---|---|
| Clearwater | `/services/clearwater` | [custom ironwork Clearwater] · "custom ironwork Clearwater" · [ironwork near Clearwater] · "metal fabrication Clearwater" · [custom metalwork Clearwater] · "wrought iron Clearwater" · "ironwork contractor Clearwater" |
| Tampa | `/services/tampa` | [custom ironwork Tampa] · "custom ironwork Tampa" · [ironwork near Tampa] · "metal fabrication Tampa" · [custom metalwork Tampa] · "wrought iron Tampa" · "ironwork contractor Tampa" |
| St. Petersburg | `/services/st-petersburg` | [custom ironwork St. Petersburg] · "custom ironwork St. Petersburg" · [ironwork near St. Petersburg] · "metal fabrication St. Petersburg" · [custom metalwork St. Petersburg] · "wrought iron St. Petersburg" · "ironwork contractor St. Petersburg" |
| Orlando | `/services/orlando` | [custom ironwork Orlando] · "custom ironwork Orlando" · [ironwork near Orlando] · "metal fabrication Orlando" · [custom metalwork Orlando] · "wrought iron Orlando" · "ironwork contractor Orlando" |
| Jacksonville | `/services/jacksonville` | [custom ironwork Jacksonville] · "custom ironwork Jacksonville" · [ironwork near Jacksonville] · "metal fabrication Jacksonville" · [custom metalwork Jacksonville] · "wrought iron Jacksonville" · "ironwork contractor Jacksonville" |
| Miami | `/services/miami` | [custom ironwork Miami] · "custom ironwork Miami" · [ironwork near Miami] · "metal fabrication Miami" · [custom metalwork Miami] · "wrought iron Miami" · "ironwork contractor Miami" |
| Fort Lauderdale | `/services/fort-lauderdale` | [custom ironwork Fort Lauderdale] · "custom ironwork Fort Lauderdale" · [ironwork near Fort Lauderdale] · "metal fabrication Fort Lauderdale" · [custom metalwork Fort Lauderdale] · "wrought iron Fort Lauderdale" · "ironwork contractor Fort Lauderdale" |
| Naples | `/services/naples` | [custom ironwork Naples] · "custom ironwork Naples" · [ironwork near Naples] · "metal fabrication Naples" · [custom metalwork Naples] · "wrought iron Naples" · "ironwork contractor Naples" |
| Fort Myers | `/services/fort-myers` | [custom ironwork Fort Myers] · "custom ironwork Fort Myers" · [ironwork near Fort Myers] · "metal fabrication Fort Myers" · [custom metalwork Fort Myers] · "wrought iron Fort Myers" · "ironwork contractor Fort Myers" |
| Sarasota | `/services/sarasota` | [custom ironwork Sarasota] · "custom ironwork Sarasota" · [ironwork near Sarasota] · "metal fabrication Sarasota" · [custom metalwork Sarasota] · "wrought iron Sarasota" · "ironwork contractor Sarasota" |
| Lakeland | `/services/lakeland` | [custom ironwork Lakeland] · "custom ironwork Lakeland" · [ironwork near Lakeland] · "metal fabrication Lakeland" · [custom metalwork Lakeland] · "wrought iron Lakeland" · "ironwork contractor Lakeland" |
| Gainesville | `/services/gainesville` | [custom ironwork Gainesville] · "custom ironwork Gainesville" · [ironwork near Gainesville] · "metal fabrication Gainesville" · [custom metalwork Gainesville] · "wrought iron Gainesville" · "ironwork contractor Gainesville" |
| Ocala | `/services/ocala` | [custom ironwork Ocala] · "custom ironwork Ocala" · [ironwork near Ocala] · "metal fabrication Ocala" · [custom metalwork Ocala] · "wrought iron Ocala" · "ironwork contractor Ocala" |
| Daytona Beach | `/services/daytona-beach` | [custom ironwork Daytona Beach] · "custom ironwork Daytona Beach" · [ironwork near Daytona Beach] · "metal fabrication Daytona Beach" · [custom metalwork Daytona Beach] · "wrought iron Daytona Beach" · "ironwork contractor Daytona Beach" |
| Brandon | `/services/brandon` | [custom ironwork Brandon] · "custom ironwork Brandon" · [ironwork near Brandon] · "metal fabrication Brandon" · [custom metalwork Brandon] · "wrought iron Brandon" · "ironwork contractor Brandon" |
| Wesley Chapel | `/services/wesley-chapel` | [custom ironwork Wesley Chapel] · "custom ironwork Wesley Chapel" · [ironwork near Wesley Chapel] · "metal fabrication Wesley Chapel" · [custom metalwork Wesley Chapel] · "wrought iron Wesley Chapel" · "ironwork contractor Wesley Chapel" |
| New Port Richey | `/services/new-port-richey` | [custom ironwork New Port Richey] · "custom ironwork New Port Richey" · [ironwork near New Port Richey] · "metal fabrication New Port Richey" · [custom metalwork New Port Richey] · "wrought iron New Port Richey" · "ironwork contractor New Port Richey" |
| Riverview | `/services/riverview` | [custom ironwork Riverview] · "custom ironwork Riverview" · [ironwork near Riverview] · "metal fabrication Riverview" · [custom metalwork Riverview] · "wrought iron Riverview" · "ironwork contractor Riverview" |
| Lutz | `/services/lutz` | [custom ironwork Lutz] · "custom ironwork Lutz" · [ironwork near Lutz] · "metal fabrication Lutz" · [custom metalwork Lutz] · "wrought iron Lutz" · "ironwork contractor Lutz" |
| Land O Lakes | `/services/land-o-lakes` | [custom ironwork Land O Lakes] · "custom ironwork Land O Lakes" · [ironwork near Land O Lakes] · "metal fabrication Land O Lakes" · [custom metalwork Land O Lakes] · "wrought iron Land O Lakes" · "ironwork contractor Land O Lakes" |
| Sun City Center | `/services/sun-city-center` | [custom ironwork Sun City Center] · "custom ironwork Sun City Center" · [ironwork near Sun City Center] · "metal fabrication Sun City Center" · [custom metalwork Sun City Center] · "wrought iron Sun City Center" · "ironwork contractor Sun City Center" |
### Configuración local

| Ajuste | Valor |
|---|---|
| Tipo | Search · intención local |
| Ubicación | Presencia física en cada ciudad o radio realmente atendido |
| Idioma | Inglés; español en campaña separada |
| Horario | Lun–Vie 8:00–17:00 ET; sábado 9:00–14:00 ET |
| Puja | Maximize Conversions |
| Call asset | +1 (813) 797-2316 |
| Landing | /services/{{city}} |

### Keywords negativas

**Lista compartida inicial:**

- `jobs`
- `job`
- `career`
- `careers`
- `salary`
- `apprenticeship`
- `school`
- `class`
- `course`
- `training`
- `DIY`
- `how to`
- `plans`
- `blueprint`
- `kit`
- `used`
- `scrap`
- `wholesale`
- `parts`
- `hinges only`
- `home depot`
- `lowes`
- `amazon`
- `welding jobs`
- `metalworking class`
- `free plans`
- `pdf`
- `tutorial`
- `youtube`

**Negativas para evitar competir con las campañas específicas de servicio:**

- `gate`
- `gates`
- `railing`
- `railings`
- `door`
- `doors`
- `fence`
- `fencing`
- `repair parts`
- `scrap metal`

Estas negativas deben revisarse después de la primera semana. Si una ciudad no tiene campaña de servicio con presupuesto suficiente, no bloquear una consulta de alto valor solo para evitar solapamiento.

### RSA local

Usar el banco de anuncios local del documento principal, reemplazando la ciudad en titulares y descripciones. El titular y la landing deben coincidir: “Custom Ironwork in Tampa” → `/services/tampa`.

### Extensiones

Call asset, sitelinks a los cuatro servicios, Portfolio y Quote; callouts `Serving Sun City Center`, `Free On-Site Visit`, `No Deposit`, `Talk to the Studio`. No usar inserción dinámica de ciudad si el texto no coincide con la página.

## Campaña 6 — SRCH | Brand | Iron Transformation

**Objetivo:** capturar demanda de marca, proteger el nombre y convertir usuarios que ya conocen Iron Transformation.
**URL final:** `/`
**Presupuesto inicial:** 10% — $10/día en el ejemplo.
**Conversión primaria:** llamada de 60+ segundos o formulario enviado.
**Estrategia:** presencia en Florida; mantener presupuesto controlado y comprobar que no esté canibalizando tráfico orgánico de forma innecesaria.

### Keywords positivas

- `[iron transformation]`
- `[iron transformation llc]`
- `"iron transformation clearwater"`
- `"iron transformation phone"`
- `"iron transformation gates"`
- `"iron transformation reviews"`
- `"iron transformation bbb"`
- `"iron transformation address"`
- `"iron transformation portfolio"`
### Keywords negativas

**Lista compartida:**

- `jobs`
- `job`
- `career`
- `careers`
- `salary`
- `apprenticeship`
- `school`
- `class`
- `course`
- `training`
- `DIY`
- `how to`
- `plans`
- `blueprint`
- `kit`
- `used`
- `scrap`
- `wholesale`
- `parts`
- `hinges only`
- `home depot`
- `lowes`
- `amazon`
- `welding jobs`
- `metalworking class`
- `free plans`
- `pdf`
- `tutorial`
- `youtube`

**Negativas específicas:**

- `login`
- `sign in`
- `account`
- `vendor`
- `supplier`
- `wholesale parts`

No bloquear `BBB`, `reviews`, `complaint` o `contact`: son búsquedas de reputación o intención comercial que deben poder llegar al perfil y al sitio.

### Configuración y anuncios

- Usar la RSA de Marca del documento principal, con el teléfono y `Free On-Site Visit`.
- Sitelinks: Gates, Railings, Iron Doors, Fencing, Portfolio y Quote.
- Callouts: `Clearwater Studio`, `Serving Florida`, `Licensed & Insured`, `No Deposit`.
- No usar keywords de competidores en la campaña de marca sin una revisión legal y de políticas.
- Medir llamadas de marca por separado para saber cuánta demanda es nueva y cuánta ya conocía el negocio.

## Campaña 7 — TEST | Remarketing + PMax | Qualified Intent

Esta campaña se activa en fase 2. No reemplaza las campañas Search de alta intención.

**Condición de activación:** tener al menos 30 conversiones calificadas en 30 días, audiencias con consentimiento y capacidad de responder las llamadas/SMS.
**Presupuesto inicial:** 5% — $5/día en el ejemplo.
**Objetivo:** recuperar usuarios que vieron una landing, portfolio o cotización pero no completaron una acción.

### Asset groups y URLs

| Asset group | URL final | Search themes / señales de intención |
|---|---|---|
| Asset Group — Gates | /gates | custom iron gates Florida · wrought iron driveway gate · iron gate installer near me |
| Asset Group — Railings | /railings | custom iron railings Florida · wrought iron stair railing · iron balcony railing |
| Asset Group — Iron Doors | /iron-doors | custom iron entry doors Florida · wrought iron front door · double iron entry doors |
| Asset Group — Fencing | /fencing | custom iron fencing Florida · ornamental iron fence · iron fence installation |
| Asset Group — General / Home | / | custom ironwork Florida · ironwork Clearwater · custom metalwork near me |
### Configuración PMax / remarketing

- Campaña PMax separada de Search; no mezclar datos de marca y servicios en el mismo asset group.
- Desactivar expansión de URL al inicio para controlar que el tráfico use HOME o landing específica.
- Subir logo real, imágenes de proyectos, textos RSA adaptados, 3 proporciones de imagen y video propio si está disponible.
- Audiencias de señal: visitantes de `/gates`, `/railings`, `/iron-doors`, `/fencing`, `/quote` iniciado sin envío, visitantes de portfolio y listas de clientes con consentimiento válido.
- Conversiones: llamadas calificadas, formularios enviados y visitas agendadas; mantener page views como señal secundaria, no como objetivo principal.
- Revisar placements, términos de búsqueda y calidad de llamadas cada semana.

### Keywords positivas y negativas en PMax

PMax utiliza **Search themes**, no keywords positivas con el mismo control de una campaña Search. Las señales positivas son las que aparecen en la tabla de asset groups. No tratarlas como una restricción exacta.

Las negativas se aplican mediante exclusiones de cuenta/campaña disponibles para la cuenta y deben incluir como mínimo:

- `jobs`
- `job`
- `career`
- `careers`
- `salary`
- `apprenticeship`
- `school`
- `class`
- `course`
- `training`
- `DIY`
- `how to`
- `plans`
- `blueprint`
- `kit`
- `used`
- `scrap`
- `wholesale`
- `parts`
- `hinges only`
- `home depot`
- `lowes`
- `amazon`
- `welding jobs`
- `metalworking class`
- `free plans`
- `pdf`
- `tutorial`
- `youtube`
Añadir exclusiones de marca solo si la campaña de marca Search está funcionando y se quiere medir PMax sin demanda de marca. No excluir automáticamente términos de servicio de PMax hasta comprobar que no esté generando llamadas calificadas.

### Remarketing Display opcional

Si se crea una campaña Display separada, usar solo audiencias de visitantes de los últimos 30 días, quote starters sin envío y usuarios que vieron una landing de servicio. Excluir conversiones ya logradas y mantener frecuencia baja para no molestar: máximo 2–3 impresiones por usuario por semana. El mensaje debe ser recordatorio, no una promesa de descuento inventada.

## Checklist de carga y QA antes de activar

1. Crear las campañas con los nombres exactos y presupuestos definidos.
2. Crear cada grupo de anuncios con una sola intención.
3. Cargar keywords positivas en exacta y frase.
4. Cargar negativas compartidas y específicas por campaña.
5. Crear una RSA por grupo con 15 titulares y 4 descripciones dentro de los límites.
6. Añadir call asset con horario de atención y revisar el número.
7. Añadir sitelinks, callouts y structured snippets.
8. Revisar que la URL final corresponda al servicio o ciudad del anuncio.
9. Probar en móvil: llamada, SMS, formulario, idioma y navegación.
10. Confirmar que `phone_click`, `sms_click` y `quote_submitted` llegan a la analítica.
11. Activar primero Search; esperar datos antes de abrir amplia, Partners, Display o PMax.
12. Revisar Search Terms y calidad de llamadas a diario en la primera semana.

**Criterio de optimización:** subir presupuesto a campañas y grupos que generen llamadas calificadas y visitas agendadas; no premiar únicamente impresiones, clics baratos o formularios sin respuesta.
