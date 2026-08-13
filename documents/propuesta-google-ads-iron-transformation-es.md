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
