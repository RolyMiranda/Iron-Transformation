# Google Ads · fichas de construcción por campaña
## Iron Transformation · Florida completa · presupuesto de $4,000 USD/mes

**Versión:** 2.1
**Fecha:** 17 de agosto de 2026  
**Objetivo:** crear campañas Search independientes para marca, Home y cada servicio principal, con llamadas telefónicas como conversión primaria.

Este documento es la guía operativa para crear las campañas directamente en Google Ads. No es un administrador de campañas dentro de la aplicación.

---

## 0. Datos comunes para todas las campañas

### Negocio

- **Marca:** Iron Transformation
- **Teléfono:** `+1 813 797 2316`
- **Base publicada:** Clearwater, Florida
- **Cobertura inicial:** todo Florida
- **Idioma de anuncios:** inglés
- **Red:** Google Search
- **Search Partners:** apagado durante los primeros 30 días
- **Display expansion:** apagado
- **Ubicación:** Florida
- **Opción de ubicación:** personas que están físicamente en las ubicaciones objetivo
- **Presupuesto total:** $4,000/mes
- **Presupuesto diario total redondeado:** $131/día

### Horario de contacto

- Monday–Friday: 8:00 AM–5:00 PM
- Saturday: 9:00 AM–2:00 PM
- Sunday: sin anuncios de llamada al inicio

Los anuncios pueden mantenerse activos fuera del horario si se desea recibir formularios, pero la extensión de llamada debe respetar el horario en el que alguien puede contestar.

### Resumen del presupuesto diario propuesto

| Campaña | Presupuesto mensual | Presupuesto diario propuesto |
|---|---:|---:|
| Brand | $300 | **$10/día** |
| Home | $700 | **$20/día** |
| Custom Iron Doors | $900 | **$30/día** |
| Custom Iron Gates | $900 | **$30/día** |
| Custom Iron Railings | $600 | **$20/día** |
| Custom Iron Fencing | $400 | **$15/día** |
| Custom Iron Staircases | $200 | **$6/día** |
| **Total redondeado** | **$4,000** | **$131/día** |

Los importes diarios son una propuesta de control con cifras cerradas. Google Ads puede gastar más o menos en un día concreto, pero el presupuesto mensual debe mantenerse dentro del límite de $4,000.

### Configuración de puja

Usar la siguiente secuencia:

1. Primeros 14 días: **Maximize Clicks**, con keywords exactas y de frase.
2. Revisar términos de búsqueda todos los días durante la primera semana.
3. Pasar a **Maximize Conversions** únicamente cuando el tracking esté verificado y existan conversiones reales suficientes.
4. No fijar un CPA objetivo antes de conocer el costo real de las llamadas calificadas.

### Conversiones

#### Primaria

```text
IT - Primary - Phone Call - Website
IT - Primary - Phone Call - Ads
```

Configurar una duración mínima inicial de 60 segundos para separar llamadas accidentales de conversaciones con intención. Revisar este umbral después de 30 días.

#### Secundaria

```text
IT - Secondary - Quote Submitted
```

#### Observación, no conversión primaria

```text
IT - Observation - Quote Started
```

No contar simultáneamente la misma llamada como dos conversiones principales. Revisar la configuración de Google Ads para evitar doble conteo entre llamadas desde anuncios y llamadas desde el sitio.

### Auto-tagging y URL suffix

Activar **auto-tagging** para recibir GCLID.

Usar este final URL suffix:

```text
utm_source=google&utm_medium=cpc&utm_campaign={campaignid}&utm_term={keyword}&utm_content={creative}
```

### Assets compartidos

#### Call asset

- Phone: `+1 813 797 2316`
- Schedule: Monday–Friday 8 AM–5 PM; Saturday 9 AM–2 PM

#### Callouts

```text
Custom Fabrication
Hand-Finished Work
Designed for Your Property
Florida Service Area
Direct Studio Conversation
Real Project Work
```

#### Structured snippet

```text
Header: Services
Values: Iron Doors, Iron Gates, Iron Fencing, Iron Railings, Iron Staircases
```

#### Sitelinks

```text
Custom Iron Gates     → /gates
Custom Iron Doors     → /iron-doors
Custom Iron Railings  → /railings
Custom Iron Fencing   → /fencing
Custom Iron Staircases → /stairs
See the Work          → /portfolio
Begin a Conversation  → /quote
```

### Negativas globales iniciales

Aplicar a todas las campañas, excepto si una búsqueda se revisa manualmente y se decide conservarla:

```text
jobs
job
career
careers
salary
apprenticeship
school
class
training
tutorial
diy
how to
plans
blueprint
pattern
template
free
cheap
used
scrap
wholesale
supplies
material
welding job
```

No agregar automáticamente `commercial`, `builder`, `architect`, `designer`, `repair` o `automatic` como negativas. Primero revisar si representan oportunidades reales.

---

# CAMPAÑA 1 · BRAND

## 1.1 Configuración

- **Campaign name:** `IT_Search_BRAND_Florida`
- **Tipo:** Search
- **Objetivo:** Leads
- **Presupuesto mensual:** $300
- **Presupuesto diario propuesto:** **$10/día**
- **Landing:** `/`
- **Ubicación:** todo Florida
- **Idioma:** English
- **Conversión primaria:** llamadas
- **Ad groups:** ver la arquitectura detallada en la sección 8.

La campaña de marca debe permanecer separada de todas las campañas genéricas. Su función es proteger la búsqueda de personas que ya conocen Iron Transformation y capturar contactos de alta intención.

## 1.2 Keywords

Usar cada keyword en exact match y phrase match:

```text
[iron transformation]
"iron transformation"
[iron transformation florida]
"iron transformation florida"
[iron transformation clearwater]
"iron transformation clearwater"
[iron transformation ironwork]
"iron transformation ironwork"
[iron transformation gates]
"iron transformation gates"
[iron transformation doors]
"iron transformation doors"
```

## 1.3 Negativas específicas

```text
jobs
careers
salary
login
complaint
supplier
wholesale
```

No excluir `phone`, `address`, `contact`, `reviews` o `portfolio` sin revisar el término; pueden ser búsquedas de contacto válidas.

## 1.4 RSA

Crear un responsive search ad con estos assets. Mantener cada headline dentro del límite de 30 caracteres y cada description dentro del límite de 90 caracteres al cargarlo.

### Headlines

```text
Iron Transformation
Custom Ironwork Florida
Call Iron Transformation
Florida Ironwork Studio
Custom Gates & Iron Doors
Hand-Finished Ironwork
Built for Your Address
Talk With the Studio
Custom Iron Fabrication
See Our Ironwork
Designed for Florida Homes
Request a Conversation
Custom Railings & Fences
Start Your Project
Call +1 813 797 2316
```

### Descriptions

```text
Custom gates, doors, railings, fences and stairs for Florida properties. Call the studio.
Speak directly with Iron Transformation about your property, design and timeline.
Explore real work and choose the service that fits your Florida project.
Call +1 813 797 2316 or start with a project conversation online.
```

## 1.5 Sitelinks específicos

```text
Custom Iron Gates      → /gates
Custom Iron Doors      → /iron-doors
Custom Iron Railings   → /railings
See Our Work           → /portfolio
```

## 1.6 Qué revisar

- Que el anuncio aparezca cuando se busca la marca.
- Que la llamada vaya al número correcto.
- Que ningún competidor esté ocupando el mensaje principal.
- Que la campaña no consuma presupuesto excesivo frente a las campañas de servicio.

---

# CAMPAÑA 2 · HOME / CUSTOM IRONWORK

## 2.1 Configuración

- **Campaign name:** `IT_Search_HOME_CustomIronwork_Florida`
- **Tipo:** Search
- **Objetivo:** Leads
- **Presupuesto mensual:** $700
- **Presupuesto diario propuesto:** **$20/día**
- **Landing:** `/`
- **Ubicación:** todo Florida
- **Idioma:** English
- **Conversión primaria:** llamadas
- **Ad groups:** ver la arquitectura detallada en la sección 8.

Esta campaña captura búsquedas generales. Las búsquedas que mencionan claramente puertas, portones, cercas, barandas o escaleras deben migrar hacia sus campañas específicas.

## 2.2 Keywords

```text
[custom ironwork]
"custom ironwork"
[custom ironwork florida]
"custom ironwork florida"
[custom iron fabrication]
"custom iron fabrication"
[ornamental ironwork]
"ornamental ironwork"
[architectural metalwork]
"architectural metalwork"
[custom metalwork near me]
"custom metalwork near me"
[iron contractor near me]
"iron contractor near me"
[custom iron company]
"custom iron company"
[hand forged ironwork]
"hand forged ironwork"
[custom metalwork florida]
"custom metalwork florida"
```

## 2.3 Negativas específicas para evitar canibalización

```text
iron doors
iron door
entry doors
front doors
iron gates
driveway gates
iron fencing
iron fence
iron railings
iron railing
handrails
iron staircases
stair railings
staircase railing
```

## 2.4 RSA

### Headlines

```text
Custom Ironwork Florida
Custom Iron Fabrication
Gates Doors & Railings
Built for Your Property
Florida Ironwork Studio
Hand-Finished Ironwork
Custom Metalwork Near You
Talk With the Studio
Design Around Your Home
Architectural Metalwork
Start With a Conversation
Made for Florida Homes
Call +1 813 797 2316
See Our Real Work
Request a Quote
```

### Descriptions

```text
Bring your property custom ironwork designed for the space. Call the Florida studio.
Tell us what you are building, replacing, or refining. Speak with the studio directly.
Explore real gates, doors, railings, fences and stair work before you contact us.
Call +1 813 797 2316 or begin with a project conversation online.
```

## 2.5 Landing requirements

Above the fold must include:

- `Custom Ironwork for Florida Properties`.
- Phone number and click-to-call button.
- Secondary quote CTA.
- One verified project image.
- Links to doors, gates, fencing, railings and stairs.
- Short statement that the studio is based in Clearwater and serves Florida.

---

# CAMPAÑA 3 · CUSTOM IRON DOORS

## 3.1 Configuración

- **Campaign name:** `IT_Search_DOORS_CustomIronDoors_Florida`
- **Tipo:** Search
- **Objetivo:** Leads
- **Presupuesto mensual:** $900
- **Presupuesto diario propuesto:** **$30/día**
- **Landing:** `/iron-doors`
- **Ubicación:** todo Florida
- **Idioma:** English
- **Conversión primaria:** llamadas
- **Ad groups:** ver la arquitectura detallada en la sección 8.

## 3.2 Keywords

```text
[custom iron doors]
"custom iron doors"
[custom iron entry doors]
"custom iron entry doors"
[custom iron front doors]
"custom iron front doors"
[iron front doors]
"iron front doors"
[wrought iron entry doors]
"wrought iron entry doors"
[custom metal front door]
"custom metal front door"
[iron door installation]
"iron door installation"
[custom steel entry door]
"custom steel entry door"
[iron double entry doors]
"iron double entry doors"
```

## 3.3 Negativas específicas

```text
gates
gate
fencing
fence
railings
railings
handrails
staircase
stairs
screen door
sliding glass door
garage door
door repair
door hardware
replacement parts
```

Revisar antes de excluir `security door`, `commercial door`, `automatic` o `replacement`; pueden ser oportunidades distintas.

## 3.4 RSA

### Headlines

```text
Custom Iron Entry Doors
Custom Iron Front Doors
Make the Entrance Complete
Hand-Finished Iron Doors
Designed for Your Home
Florida Iron Door Studio
Architectural Entry Doors
Built Around Your Address
Talk About Your Door
Custom Metal Entry Doors
Call +1 813 797 2316
See Our Iron Door Work
Request Door Consultation
Designed for Florida Homes
Start Your Door Project
```

### Descriptions

```text
Custom iron entry doors designed around your architecture and finished for your property.
Create a stronger first impression with a door made for the entrance, not off the shelf.
Call +1 813 797 2316 to discuss dimensions, design direction and installation.
See real iron door work and start a direct conversation with the Florida studio.
```

## 3.5 Assets y landing

- Sitelink: `See Iron Door Work` → `/portfolio`
- Sitelink: `Begin a Door Conversation` → `/quote`
- Callout: `Custom Entry Doors`
- Callout: `Designed for Your Home`
- Structured snippet value: `Iron Entry Doors`

La landing debe mostrar el CTA telefónico antes de la galería, explicar el proceso de medición y diseño y evitar prometer precios sin conocer el proyecto.

---

# CAMPAÑA 4 · CUSTOM IRON GATES

## 4.1 Configuración

- **Campaign name:** `IT_Search_GATES_CustomIronGates_Florida`
- **Tipo:** Search
- **Objetivo:** Leads
- **Presupuesto mensual:** $900
- **Presupuesto diario propuesto:** **$30/día**
- **Landing:** `/gates`
- **Ubicación:** todo Florida
- **Idioma:** English
- **Conversión primaria:** llamadas
- **Ad groups:** ver la arquitectura detallada en la sección 8.

## 4.2 Keywords

```text
[custom iron gates]
"custom iron gates"
[iron driveway gates]
"iron driveway gates"
[ornamental iron gates]
"ornamental iron gates"
[custom driveway gate]
"custom driveway gate"
[iron gate installation]
"iron gate installation"
[wrought iron driveway gate]
"wrought iron driveway gate"
[custom entry gates]
"custom entry gates"
[iron courtyard gates]
"iron courtyard gates"
[pedestrian iron gates]
"pedestrian iron gates"
```

## 4.3 Negativas específicas

```text
doors
door
fencing
fence
railings
railings
handrails
staircase
stairs
pool gate
baby gate
pet gate
gate opener repair
chain link
temporary gate
```

Revisar `automatic gate`, `security gate` y `commercial gate` antes de excluirlos; pueden requerir calificación, no necesariamente rechazo.

## 4.4 RSA

### Headlines

```text
Custom Iron Gates
Driveway Gates Florida
Ornamental Iron Gates
Custom Entry & Courtyard
Built for Your Property
Hand-Finished Iron Gates
Iron Gate Design Studio
Stronger First Impression
Talk About Your Gate
Custom Driveway Gates
Call +1 813 797 2316
See Our Gate Work
Request a Gate Consultation
Designed for Florida Homes
Start Your Gate Project
```

### Descriptions

```text
Custom driveway, entry and courtyard gates designed for the architecture of your property.
Build a stronger first impression with hand-finished ironwork made for the space.
Call +1 813 797 2316 to discuss dimensions, access, design and installation.
Explore real gate work and start a direct conversation with the Florida studio.
```

## 4.5 Assets y landing

- Sitelink: `See Gate Projects` → `/portfolio`
- Sitelink: `Begin a Gate Conversation` → `/quote`
- Callout: `Custom Driveway Gates`
- Callout: `Entry & Courtyard Gates`
- Structured snippet value: `Driveway Gates, Entry Gates, Courtyard Gates`

La landing debe separar driveway gates, pedestrian gates y courtyard gates. El teléfono debe estar visible antes de pedir medidas o enviar un formulario.

---

# CAMPAÑA 5 · CUSTOM IRON RAILINGS / BARANDAS

## 5.1 Configuración

- **Campaign name:** `IT_Search_RAILINGS_CustomIronRailings_Florida`
- **Tipo:** Search
- **Objetivo:** Leads
- **Presupuesto mensual:** $600
- **Presupuesto diario propuesto:** **$20/día**
- **Landing:** `/railings`
- **Ubicación:** todo Florida
- **Idioma:** English
- **Conversión primaria:** llamadas
- **Ad groups:** ver la arquitectura detallada en la sección 8.

## 5.2 Keywords

```text
[custom iron railings]
"custom iron railings"
[iron handrails]
"iron handrails"
[custom metal railings]
"custom metal railings"
[iron balcony railings]
"iron balcony railings"
[iron porch railings]
"iron porch railings"
[iron railing installation]
"iron railing installation"
[custom stair handrails]
"custom stair handrails"
[interior iron railings]
"interior iron railings"
[exterior iron railings]
"exterior iron railings"
```

## 5.3 Negativas específicas

```text
doors
door
gates
gate
fencing
fence
staircase
stairs
pool handrail
grab bar
medical railing
curtain rail
curtain rod
deck railing kit
railing parts
```

Revisar `commercial railing`, `ADA railing`, `balcony railing` y `stair railing` antes de excluirlos.

## 5.4 RSA

### Headlines

```text
Custom Iron Railings
Stair & Balcony Railings
Hand-Finished Railings
Custom Iron Handrails
Railings Measured for You
Florida Railing Studio
Porch & Balcony Railings
Interior Iron Railings
Strong Detail, Safer Movement
Built for Your Home
Call +1 813 797 2316
See Real Railing Work
Request a Railing Consult
Talk With the Studio
Start Your Railing Project
```

### Descriptions

```text
Custom iron railings for stairs, balconies, porches and terraces across Florida.
Improve movement and architectural detail with railings measured for your property.
Call +1 813 797 2316 to discuss dimensions, finish and installation.
Explore real railing work and begin a direct conversation with the studio.
```

## 5.5 Assets y landing

- Sitelink: `See Railing Work` → `/portfolio`
- Sitelink: `Begin a Railing Conversation` → `/quote`
- Callout: `Stair & Balcony Railings`
- Callout: `Measured for Your Property`
- Structured snippet value: `Stair Railings, Balcony Railings, Porch Railings, Handrails`

La landing debe diferenciar barandas de escaleras, balcones, porches y terrazas. El anuncio no debe enviar búsquedas de puertas o portones a esta página.

---

# CAMPAÑA 6 · CUSTOM IRON FENCING / CERCAS

## 6.1 Configuración

- **Campaign name:** `IT_Search_FENCING_CustomIronFencing_Florida`
- **Tipo:** Search
- **Objetivo:** Leads
- **Presupuesto mensual:** $400
- **Presupuesto diario propuesto:** **$15/día**
- **Landing:** `/fencing`
- **Ubicación:** todo Florida
- **Idioma:** English
- **Conversión primaria:** llamadas
- **Ad groups:** ver la arquitectura detallada en la sección 8.

## 6.2 Keywords

```text
[custom iron fencing]
"custom iron fencing"
[ornamental iron fence]
"ornamental iron fence"
[wrought iron fence florida]
"wrought iron fence florida"
[wrought iron fence installation]
"wrought iron fence installation"
[custom iron fence]
"custom iron fence"
[decorative iron fencing]
"decorative iron fencing"
[iron fence contractor]
"iron fence contractor"
[custom metal fence]
"custom metal fence"
[iron property fence]
"iron property fence"
```

## 6.3 Negativas específicas

```text
doors
door
gates
gate
railings
railings
handrails
staircase
stairs
chain link
vinyl fence
wood fence
temporary fence
fence rental
fence repair
fence materials
```

Revisar `security fence`, `commercial fence`, `pool fence` y `automatic gate` antes de excluirlos.

## 6.4 RSA

### Headlines

```text
Custom Iron Fencing
Ornamental Iron Fence
Wrought Iron Fence Florida
Boundaries With Detail
Custom Security Fencing
Hand-Finished Iron Fence
Built for Florida Properties
Architectural Iron Fencing
Talk About Your Fence
Custom Fence Design
Call +1 813 797 2316
See Our Fence Work
Request a Fence Consult
Strong Lines, Considered Detail
Start Your Fence Project
```

### Descriptions

```text
Custom iron fencing that adds boundary, security and architectural detail to your property.
Create an ornamental boundary designed around the home, landscape and entry sequence.
Call +1 813 797 2316 to discuss the property, measurements and design direction.
See real fencing work and begin a direct conversation with the Florida studio.
```

## 6.5 Assets y landing

- Sitelink: `See Fencing Work` → `/portfolio`
- Sitelink: `Begin a Fence Conversation` → `/quote`
- Callout: `Ornamental Boundaries`
- Callout: `Designed for Your Property`
- Structured snippet value: `Ornamental Fences, Property Fences, Security Fences`

La landing debe explicar que se trata de herrería personalizada y no de una empresa de cercas económicas, chain-link o renta de cercas.

---

# CAMPAÑA 7 · CUSTOM IRON STAIRCASES / ESCALERAS

## 7.1 Configuración

- **Campaign name:** `IT_Search_STAIRS_CustomIronStaircases_Florida`
- **Tipo:** Search
- **Objetivo:** Leads
- **Presupuesto mensual:** $200
- **Presupuesto diario propuesto:** **$6/día**
- **Landing:** `/stairs`
- **Ubicación:** todo Florida
- **Idioma:** English
- **Conversión primaria:** llamadas
- **Ad groups:** ver la arquitectura detallada en la sección 8.

El presupuesto es menor porque esta campaña se usará inicialmente como prueba controlada. Si las llamadas son calificadas, mover presupuesto desde grupos débiles.

## 7.2 Keywords

```text
[custom iron staircases]
"custom iron staircases"
[iron staircase railing]
"iron staircase railing"
[custom stair railings]
"custom stair railings"
[metal stair railing]
"metal stair railing"
[iron stair railing installation]
"iron stair railing installation"
[custom staircase railing]
"custom staircase railing"
[iron stair handrails]
"iron stair handrails"
[custom metal staircase]
"custom metal staircase"
[interior iron stair railing]
"interior iron stair railing"
```

## 7.3 Negativas específicas

```text
doors
door
gates
gate
fencing
fence
balcony railing
porch railing
pool handrail
stair carpet
stair lift
stair chair
stair repair
stair parts
wood staircase
spiral staircase kit
```

Revisar `stair railing`, `commercial stairs`, `interior stairs` y `custom staircase` antes de excluirlos.

## 7.4 RSA

### Headlines

```text
Custom Iron Staircases
Iron Stair Railings
Custom Stair Railings
Measured for Your Home
Hand-Finished Stair Detail
Florida Stair Railing Studio
Metal Stair Railings
Ironwork for Safer Movement
Built Around Your Stair
Talk About Your Stair Project
Call +1 813 797 2316
See Our Stair Work
Request a Stair Consultation
Custom Staircase Ironwork
Start Your Stair Project
```

### Descriptions

```text
Custom iron stair railings and architectural stairwork measured for your property.
Bring stronger detail and safer movement to a staircase designed around the home.
Call +1 813 797 2316 to discuss the stair, dimensions, finish and installation.
Explore real stair work and begin a direct conversation with the Florida studio.
```

## 7.5 Assets y landing

- Sitelink: `See Stair Work` → `/portfolio`
- Sitelink: `Begin a Stair Conversation` → `/quote`
- Callout: `Measured Stair Railings`
- Callout: `Architectural Ironwork`
- Structured snippet value: `Stair Railings, Staircase Ironwork, Handrails`

La landing debe aclarar la diferencia entre una baranda de escalera y una escalera completa. No usar el término “staircase” si el proyecto solo incluye railing.

---

## 8. Arquitectura completa: campaña y grupos de anuncios

La captura muestra la vista real de Google Ads con campañas, grupos de anuncios y anuncios pausados. El plan final debe cargarse con esta jerarquía:

```text
Campaña
└── Grupo de anuncios
    ├── Keywords exactas y de frase
    ├── 1 RSA específico
    ├── Landing del servicio
    └── Assets y conversiones de la campaña
```

El presupuesto se define a nivel de **campaña**, no a nivel de grupo de anuncios. Los grupos comparten el presupuesto diario de su campaña.

### Ajuste recomendado sobre la cuenta de la captura

- La campaña combinada `Doors & Railings - Search - June 28` debe exportarse y revisarse antes de pausarla, pero no debe ser la estructura final.
- Crear campañas independientes para `DOORS` y `RAILINGS` para que cada búsqueda llegue a su landing y anuncio correcto.
- La campaña `PMAX - Leads Booster - Jun 24, 2025` no forma parte del lanzamiento inicial de $4,000. Mantenerla pausada durante la prueba Search para no mezclar atribución ni presupuesto.
- Los anuncios o grupos pausados deben revisarse por términos de búsqueda, conversiones y calidad de llamadas antes de decidir si se reutiliza algún texto.
- No duplicar keywords entre grupos de la misma campaña salvo que exista una razón de segmentación documentada.

### Reglas para todos los grupos

- Crear un RSA por grupo de anuncios.
- Usar únicamente keywords exactas y de frase en la primera etapa.
- Enviar cada grupo a la URL de su servicio.
- Mantener el teléfono y call asset a nivel de campaña.
- Usar las negativas globales y las negativas específicas de la campaña.
- Revisar términos de búsqueda diariamente durante los primeros siete días.
- Las búsquedas de otro servicio deben convertirse en negativas del grupo para evitar canibalización.

---

### 8.1 `IT_Search_BRAND_Florida` · $10/día

#### Grupo `AG_BRAND_CORE`

- **Landing:** `/`
- **Intención:** personas que buscan directamente Iron Transformation.
- **Exact match:**

```text
[iron transformation]
[iron transformation florida]
[iron transformation clearwater]
```

- **Phrase match:**

```text
"iron transformation"
"iron transformation florida"
"iron transformation clearwater"
```

- **RSA headlines:**

```text
Iron Transformation
Iron Transformation Florida
Call Iron Transformation
Florida Ironwork Studio
Talk With the Studio
```

- **Descriptions:**

```text
Speak directly with Iron Transformation about your Florida ironwork project.
Call +1 813 797 2316 or begin a direct project conversation online.
```

#### Grupo `AG_BRAND_SERVICES`

- **Landing:** `/`
- **Intención:** búsquedas de marca combinadas con un servicio.
- **Exact match:**

```text
[iron transformation doors]
[iron transformation gates]
[iron transformation railings]
[iron transformation fencing]
```

- **Phrase match:**

```text
"iron transformation doors"
"iron transformation gates"
"iron transformation railings"
"iron transformation fencing"
```

- **RSA headlines:**

```text
Custom Ironwork by Iron Transformation
Iron Transformation Doors
Iron Transformation Gates
Iron Transformation Railings
Call the Ironwork Studio
```

- **Descriptions:**

```text
Find the right Iron Transformation service and speak with the studio directly.
Explore real work, then call +1 813 797 2316 about your property.
```

---

### 8.2 `IT_Search_HOME_CustomIronwork_Florida` · $20/día

#### Grupo `AG_HOME_CUSTOM_IRONWORK`

- **Landing:** `/`
- **Exact match:**

```text
[custom ironwork]
[custom ironwork florida]
[custom iron fabrication]
```

- **Phrase match:**

```text
"custom ironwork"
"custom ironwork florida"
"custom iron fabrication"
```

- **RSA headlines:**

```text
Custom Ironwork Florida
Custom Iron Fabrication
Hand-Finished Ironwork
Built for Your Property
Call the Florida Studio
```

- **Descriptions:**

```text
Custom gates, doors, railings, fences and stairs for Florida properties.
Call +1 813 797 2316 to discuss the design, property and timeline.
```

#### Grupo `AG_HOME_ARCHITECTURAL_METALWORK`

- **Landing:** `/`
- **Exact match:**

```text
[architectural metalwork]
[ornamental ironwork]
[custom architectural iron]
```

- **Phrase match:**

```text
"architectural metalwork"
"ornamental ironwork"
"custom architectural iron"
```

- **RSA headlines:**

```text
Architectural Metalwork
Ornamental Ironwork
Designed for Your Home
Made for Florida Homes
Talk With the Studio
```

- **Descriptions:**

```text
Bring architectural ironwork into the details of your Florida property.
Explore real work and start a direct conversation with the studio.
```

#### Grupo `AG_HOME_IRONWORK_NEAR_ME`

- **Landing:** `/`
- **Exact match:**

```text
[custom metalwork near me]
[iron contractor near me]
[custom metalwork florida]
```

- **Phrase match:**

```text
"custom metalwork near me"
"iron contractor near me"
"custom metalwork florida"
```

- **RSA headlines:**

```text
Custom Metalwork Near You
Florida Ironwork Studio
Custom Metalwork Florida
See Our Real Work
Call +1 813 797 2316
```

- **Descriptions:**

```text
Speak with a Florida studio about custom ironwork for your property.
Call to confirm your service, location, design direction and timeline.
```

---

### 8.3 `IT_Search_DOORS_CustomIronDoors_Florida` · $30/día

#### Grupo `AG_DOORS_CUSTOM_ENTRY`

- **Landing:** `/iron-doors`
- **Exact match:**

```text
[custom iron doors]
[custom iron entry doors]
[custom metal entry doors]
```

- **Phrase match:**

```text
"custom iron doors"
"custom iron entry doors"
"custom metal entry doors"
```

- **RSA headlines:**

```text
Custom Iron Entry Doors
Custom Iron Doors Florida
Designed for Your Home
Hand-Finished Iron Doors
Call About Your Door
```

- **Descriptions:**

```text
Custom iron entry doors designed around your architecture and finished for your property.
Call +1 813 797 2316 to discuss dimensions, design and installation.
```

#### Grupo `AG_DOORS_FRONT_DOORS`

- **Landing:** `/iron-doors`
- **Exact match:**

```text
[custom iron front doors]
[iron front doors]
[iron double entry doors]
```

- **Phrase match:**

```text
"custom iron front doors"
"iron front doors"
"iron double entry doors"
```

- **RSA headlines:**

```text
Custom Iron Front Doors
Iron Double Entry Doors
Make the Entrance Complete
Stronger First Impression
Request a Door Conversation
```

- **Descriptions:**

```text
Create a stronger first impression with a front door made for your entrance.
Discuss the door, glass, pattern, finish and installation with the studio.
```

#### Grupo `AG_DOORS_WROUGHT_IRON`

- **Landing:** `/iron-doors`
- **Exact match:**

```text
[wrought iron entry doors]
[wrought iron front door]
[custom steel entry door]
```

- **Phrase match:**

```text
"wrought iron entry doors"
"wrought iron front door"
"custom steel entry door"
```

- **RSA headlines:**

```text
Wrought Iron Entry Doors
Custom Steel Entry Door
Architectural Entry Doors
Built Around Your Address
Talk About Your Door
```

- **Descriptions:**

```text
Explore hand-finished iron and steel entry doors for Florida homes.
Call the studio before choosing materials, dimensions and design direction.
```

---

### 8.4 `IT_Search_GATES_CustomIronGates_Florida` · $30/día

#### Grupo `AG_GATES_DRIVEWAY`

- **Landing:** `/gates`
- **Exact match:**

```text
[custom driveway gates]
[iron driveway gates]
[driveway gate installation]
```

- **Phrase match:**

```text
"custom driveway gates"
"iron driveway gates"
"driveway gate installation"
```

- **RSA headlines:**

```text
Custom Driveway Gates
Iron Driveway Gates
Built for Your Property
Hand-Finished Iron Gates
Call About Your Gate
```

- **Descriptions:**

```text
Custom driveway gates designed for the architecture and access of your property.
Call +1 813 797 2316 to discuss dimensions, access and installation.
```

#### Grupo `AG_GATES_ENTRY_COURTYARD`

- **Landing:** `/gates`
- **Exact match:**

```text
[custom entry gates]
[iron courtyard gates]
[custom pedestrian gates]
```

- **Phrase match:**

```text
"custom entry gates"
"iron courtyard gates"
"custom pedestrian gates"
```

- **RSA headlines:**

```text
Custom Entry Gates
Iron Courtyard Gates
Custom Pedestrian Gates
Stronger First Impression
Start Your Gate Project
```

- **Descriptions:**

```text
Create an entry sequence with a custom gate made for the property and landscape.
Talk with the studio about scale, pattern, finish and installation.
```

#### Grupo `AG_GATES_WROUGHT_IRON`

- **Landing:** `/gates`
- **Exact match:**

```text
[ornamental iron gates]
[wrought iron driveway gate]
[iron gate contractor]
```

- **Phrase match:**

```text
"ornamental iron gates"
"wrought iron driveway gate"
"iron gate contractor"
```

- **RSA headlines:**

```text
Ornamental Iron Gates
Wrought Iron Driveway Gate
Iron Gate Design Studio
Florida Gate Fabrication
Request a Gate Consultation
```

- **Descriptions:**

```text
Hand-finished ornamental gates for driveways, courtyards and property entries.
Call to discuss your location, dimensions, design and timeline.
```

---

### 8.5 `IT_Search_RAILINGS_CustomIronRailings_Florida` · $20/día

#### Grupo `AG_RAILINGS_STAIRS`

- **Landing:** `/railings`
- **Exact match:**

```text
[custom stair railings]
[iron stair railings]
[stair railing installation]
```

- **Phrase match:**

```text
"custom stair railings"
"iron stair railings"
"stair railing installation"
```

- **RSA headlines:**

```text
Custom Stair Railings
Iron Stair Railings
Hand-Finished Railings
Measured for Your Home
Call About Stair Railings
```

- **Descriptions:**

```text
Custom iron stair railings measured and designed for your Florida property.
Call +1 813 797 2316 to discuss the stair, finish and installation.
```

#### Grupo `AG_RAILINGS_BALCONY_PORCH`

- **Landing:** `/railings`
- **Exact match:**

```text
[iron balcony railings]
[iron porch railings]
[custom exterior railings]
```

- **Phrase match:**

```text
"iron balcony railings"
"iron porch railings"
"custom exterior railings"
```

- **RSA headlines:**

```text
Iron Balcony Railings
Iron Porch Railings
Custom Exterior Railings
Built for Your Home
Talk About Your Railing
```

- **Descriptions:**

```text
Bring custom iron detail to balconies, porches and exterior transitions.
Speak with the studio about dimensions, finish and architectural direction.
```

#### Grupo `AG_RAILINGS_HANDRAILS`

- **Landing:** `/railings`
- **Exact match:**

```text
[custom iron handrails]
[iron handrails florida]
[custom metal railings]
```

- **Phrase match:**

```text
"custom iron handrails"
"iron handrails florida"
"custom metal railings"
```

- **RSA headlines:**

```text
Custom Iron Handrails
Custom Metal Railings
Strong Detail, Safer Movement
Florida Railing Studio
Request a Railing Consult
```

- **Descriptions:**

```text
Custom handrails and iron railings designed around the way your property is used.
Call the studio to discuss the project and next steps.
```

---

### 8.6 `IT_Search_FENCING_CustomIronFencing_Florida` · $15/día

#### Grupo `AG_FENCING_ORNAMENTAL`

- **Landing:** `/fencing`
- **Exact match:**

```text
[custom ornamental iron fence]
[ornamental iron fencing]
[decorative iron fencing]
```

- **Phrase match:**

```text
"custom ornamental iron fence"
"ornamental iron fencing"
"decorative iron fencing"
```

- **RSA headlines:**

```text
Custom Ornamental Iron Fence
Ornamental Iron Fencing
Boundaries With Detail
Designed for Your Property
Call About Iron Fencing
```

- **Descriptions:**

```text
Create an ornamental boundary designed around the architecture and landscape.
Call +1 813 797 2316 to discuss your property and design direction.
```

#### Grupo `AG_FENCING_WROUGHT_IRON`

- **Landing:** `/fencing`
- **Exact match:**

```text
[wrought iron fence florida]
[wrought iron fence installation]
[custom iron fence]
```

- **Phrase match:**

```text
"wrought iron fence florida"
"wrought iron fence installation"
"custom iron fence"
```

- **RSA headlines:**

```text
Wrought Iron Fence Florida
Wrought Iron Fence Installation
Custom Iron Fence
Hand-Finished Iron Fence
Start Your Fence Project
```

- **Descriptions:**

```text
Custom wrought iron fencing for Florida properties and architectural boundaries.
Speak with the studio before choosing pattern, measurements and finish.
```

#### Grupo `AG_FENCING_CONTRACTOR`

- **Landing:** `/fencing`
- **Exact match:**

```text
[iron fence contractor]
[custom metal fence florida]
[iron property fence]
```

- **Phrase match:**

```text
"iron fence contractor"
"custom metal fence florida"
"iron property fence"
```

- **RSA headlines:**

```text
Iron Fence Contractor
Custom Metal Fence Florida
Iron Property Fence
Architectural Iron Fencing
Request a Fence Consult
```

- **Descriptions:**

```text
Talk with an ironwork studio about a property fence made for the site.
Call to discuss access, measurements, design and installation.
```

---

### 8.7 `IT_Search_STAIRS_CustomIronStaircases_Florida` · $6/día

#### Grupo `AG_STAIRS_RAILINGS`

- **Landing:** `/stairs`
- **Exact match:**

```text
[custom stair railings]
[iron staircase railing]
[iron stair railing installation]
```

- **Phrase match:**

```text
"custom stair railings"
"iron staircase railing"
"iron stair railing installation"
```

- **RSA headlines:**

```text
Custom Stair Railings
Iron Staircase Railing
Measured for Your Home
Hand-Finished Stair Detail
Call About Stairwork
```

- **Descriptions:**

```text
Custom iron stair railings measured for the architecture and movement of your home.
Call +1 813 797 2316 to discuss the stair, finish and installation.
```

#### Grupo `AG_STAIRS_CUSTOM_STAIRCASES`

- **Landing:** `/stairs`
- **Exact match:**

```text
[custom iron staircases]
[custom metal staircase]
[custom staircase ironwork]
```

- **Phrase match:**

```text
"custom iron staircases"
"custom metal staircase"
"custom staircase ironwork"
```

- **RSA headlines:**

```text
Custom Iron Staircases
Custom Metal Staircase
Custom Staircase Ironwork
Built Around Your Stair
Request a Stair Consultation
```

- **Descriptions:**

```text
Architectural ironwork for staircases designed around the property and project.
Speak with the studio before planning dimensions, finish and installation.
```

---

## 10. Guía de imágenes y promociones por campaña

Las campañas iniciales son **Google Search**, por lo que el elemento principal será el texto del anuncio, la landing y la llamada. Las imágenes no sustituyen el RSA; se preparan como **image assets** cuando la cuenta y el formato sean elegibles, y también se usan en las landings y en futuras campañas visuales.

### Reglas visuales comunes

- Crear como mínimo tres fotos reales por campaña: una vista amplia, una vista de contexto y un detalle de acabado.
- Preparar cada foto en formato landscape 1.91:1, recomendado 1200 × 628, y square 1:1, recomendado 1200 × 1200.
- Usar fotografías reales de instalaciones aprobadas por Iron Transformation.
- No usar renders como si fueran proyectos terminados.
- No agregar texto promocional, precios, estrellas, sellos o claims sobre la foto.
- No usar imágenes de stock que parezcan instalaciones propias.
- Mostrar el hierro dentro de una propiedad real para que el usuario entienda escala, ubicación y resultado.
- Exportar JPG o PNG optimizado; mantener cada archivo por debajo de 5 MB.
- Usar nombres de archivo claros, por ejemplo `doors-florida-entry-wide.jpg`.

### Política de promociones

No hay que publicar un descuento o una consulta gratuita hasta que el negocio confirme que puede cumplirlo en todo Florida. Para el lanzamiento se recomienda vender el valor de la conversación directa y usar un CTA específico de cada servicio, sin inventar una oferta.

Si el negocio aprueba una promoción real, usar la misma condición en el anuncio, landing, llamada y seguimiento. No usar “free estimate”, “50% off”, “lowest price”, “same day” o “guaranteed” sin una política operativa verificable.

---

### Campaña Brand · qué debe comunicar

**Función:** capturar a personas que ya buscan Iron Transformation y llevarlas rápidamente a una llamada. No debe competir por precio ni explicar todo el catálogo.

#### Imágenes a crear

1. **Brand hero:** instalación residencial terminada donde se vea claramente la calidad general del trabajo.
2. **Craft detail:** primer plano de unión, acabado, textura o detalle artesanal real.
3. **Studio / process:** imagen real del estudio, fabricación o preparación de una pieza, sin mostrar información privada.

Nombres sugeridos:

```text
brand-florida-installation-wide.jpg
brand-hand-finished-detail-square.jpg
brand-studio-process-wide.jpg
```

#### Mensaje promocional recomendado

- Principal: `Talk With the Iron Transformation Studio`
- Alternativa: `Explore Real Florida Ironwork`
- No usar descuento en Brand: quien busca la marca ya tiene intención y un descuento puede reducir valor percibido.
- Oferta opcional, solo con aprobación: `Priority project conversation` para solicitudes que incluyan fotos y medidas iniciales.

---

### Campaña Home · qué debe comunicar

**Función:** explicar en segundos qué fabrica la empresa y ayudar al visitante a elegir entre puertas, portones, cercas, barandas y escaleras.

#### Imágenes a crear

1. **Home overview:** vista arquitectónica amplia con una instalación de hierro visible, sin saturar la escena.
2. **Service range:** una instalación donde se entienda el tipo de trabajo, sin crear un collage artificial.
3. **Material detail:** detalle de acabado que transmita fabricación personalizada.

Nombres sugeridos:

```text
home-custom-ironwork-florida-wide.jpg
home-architectural-installation-square.jpg
home-ironwork-finish-detail-wide.jpg
```

#### Mensaje promocional recomendado

- Principal: `Start With a Direct Project Conversation`
- Alternativa: `Tell Us About Your Property`
- No ofrecer una cotización gratuita hasta confirmar que la operación la utiliza realmente.
- Oferta opcional, solo con aprobación: `Initial design direction review` para proyectos con una dirección clara de servicio.

La Home debe mostrar el teléfono antes de la galería y tener un botón de llamada visible en móvil.

---

### Campaña Custom Iron Doors · qué debe comunicar

**Función:** convertir búsquedas de puertas de entrada en llamadas de alta intención.

#### Imágenes a crear

1. **Entry door hero:** puerta instalada en la fachada completa, mostrando escala y relación con la arquitectura.
2. **Door detail:** primer plano de patrón, vidrio, bisagras, manija o acabado real.
3. **Arrival experience:** vista desde el exterior hacia la entrada para comunicar la primera impresión.

Nombres sugeridos:

```text
doors-custom-entry-florida-wide.jpg
doors-forged-detail-square.jpg
doors-home-arrival-wide.jpg
```

#### Mensaje promocional recomendado

- Principal: `Schedule a Door Design Conversation`
- Alternativa: `Discuss Your Entry With the Studio`
- CTA telefónico: `Call to Discuss Your Door`
- Oferta opcional, solo con aprobación: `Entry door design review` antes de cotizar.
- No publicar precio de entrada: el costo depende de medidas, patrón, vidrio, acabado e instalación.

La imagen principal no debe ser únicamente un close-up; el usuario debe reconocer que es una puerta real instalada.

---

### Campaña Custom Iron Gates · qué debe comunicar

**Función:** captar proyectos de driveway gates, entry gates y courtyard gates.

#### Imágenes a crear

1. **Driveway gate:** portón instalado en el acceso de un vehículo, visto con suficiente contexto.
2. **Pedestrian / courtyard gate:** portón peatonal o de patio que muestre escala humana y relación con el paisaje.
3. **Gate detail:** detalle de patrón, marco, bisagras, cierre o acabado.

Nombres sugeridos:

```text
gates-custom-driveway-florida-wide.jpg
gates-courtyard-entry-square.jpg
gates-hand-finished-detail-wide.jpg
```

#### Mensaje promocional recomendado

- Principal: `Schedule a Gate Design Conversation`
- Alternativa: `Talk About Your Entry or Driveway`
- CTA telefónico: `Call About Your Gate Project`
- Oferta opcional, solo con aprobación: `Gate access and design review`.
- Si existen restricciones de automatización, no prometer motor, control de acceso o instalación eléctrica en el anuncio.

Mostrar el portón dentro de la propiedad, no recortado contra un fondo neutro, para que se entienda su tamaño y función.

---

### Campaña Custom Iron Railings / Barandas · qué debe comunicar

**Función:** captar barandas de escaleras, balcones, porches, terrazas y handrails personalizados.

#### Imágenes a crear

1. **Stair railing wide:** escalera completa con la baranda visible y suficiente contexto.
2. **Balcony / porch railing:** instalación exterior que muestre línea, proporción y relación con la fachada.
3. **Handrail detail:** detalle de agarre, unión, curva, patrón o acabado.

Nombres sugeridos:

```text
railings-custom-stair-florida-wide.jpg
railings-balcony-porch-square.jpg
railings-handrail-detail-wide.jpg
```

#### Mensaje promocional recomendado

- Principal: `Schedule a Railing Project Review`
- Alternativa: `Discuss Your Stair or Balcony`
- CTA telefónico: `Call About Custom Railings`
- Oferta opcional, solo con aprobación: `Railing measurement and design review`.
- No afirmar “code compliant” o “safer” como garantía sin revisión técnica del proyecto.

Separar visualmente escaleras interiores, balcones y barandas exteriores. No utilizar una foto de portón para esta campaña.

---

### Campaña Custom Iron Fencing / Cercas · qué debe comunicar

**Función:** captar cercas ornamentales y límites arquitectónicos personalizados, no búsquedas de cercas económicas o chain-link.

#### Imágenes a crear

1. **Property boundary:** vista larga de una cerca instalada siguiendo la propiedad.
2. **Fence and landscape:** cerca integrada con jardín, fachada o acceso.
3. **Post and finish detail:** detalle de poste, unión, patrón y acabado.

Nombres sugeridos:

```text
fencing-ornamental-property-wide.jpg
fencing-landscape-boundary-square.jpg
fencing-iron-post-detail-wide.jpg
```

#### Mensaje promocional recomendado

- Principal: `Schedule a Fence Design Conversation`
- Alternativa: `Discuss Your Property Boundary`
- CTA telefónico: `Call About Custom Iron Fencing`
- Oferta opcional, solo con aprobación: `Property boundary design review`.
- No prometer seguridad total, privacidad total o cumplimiento de HOA sin revisar el proyecto.

La imagen debe mostrar una cerca arquitectónica de hierro. Evitar fotos que parezcan chain-link, vinyl, madera o cercas temporales.

---

### Campaña Custom Iron Staircases / Escaleras · qué debe comunicar

**Función:** probar y desarrollar demanda para escaleras y stair railings personalizados, con el presupuesto más pequeño al inicio.

#### Imágenes a crear

1. **Staircase wide:** escalera completa con el hierro como elemento arquitectónico principal.
2. **Interior / exterior stair context:** vista que permita entender dónde está instalada.
3. **Stair junction detail:** detalle de unión, curva, transición o acabado.

Nombres sugeridos:

```text
stairs-custom-iron-florida-wide.jpg
stairs-interior-architectural-square.jpg
stairs-railing-junction-detail-wide.jpg
```

#### Mensaje promocional recomendado

- Principal: `Schedule a Stair Project Review`
- Alternativa: `Talk About Your Stair Railing`
- CTA telefónico: `Call About Custom Stairwork`
- Oferta opcional, solo con aprobación: `Stair railing design review`.
- No llamar “custom staircase” a un proyecto que solo incluye baranda.

Si esta campaña genera llamadas calificadas, aumentar presupuesto desde campañas con menor calidad, no desde Brand.

---

## 11. Distribución total del presupuesto

| Campaña | Mensual | Diario aproximado | Prioridad |
|---|---:|---:|---|
| Brand | $300 | $10 | Protección de marca |
| Home | $700 | $20 | Búsqueda general |
| Doors | $900 | $30 | Servicio prioritario |
| Gates | $900 | $30 | Servicio prioritario |
| Railings | $600 | $20 | Servicio prioritario |
| Fencing | $400 | $15 | Servicio específico |
| Stairs | $200 | $6 | Prueba controlada |
| **Total redondeado** | **$4,000** | **$131/día** |  |

Los presupuestos diarios son aproximados; Google Ads puede variar el gasto diario mientras respete el límite mensual promedio. El presupuesto de cada campaña debe revisarse en función de llamadas calificadas, no de clics baratos.

---

## 12. Orden exacto para crear las campañas

### Paso 1 · Crear conversiones

1. Crear llamada desde anuncios.
2. Crear llamada desde sitio.
3. Crear `Quote Submitted`.
4. Marcar llamadas como primarias.
5. Marcar quote como secundaria.
6. Confirmar que el número sea `+1 813 797 2316`.
7. Probar una llamada y confirmar que la acción no se duplica.

### Paso 2 · Configurar ajustes comunes

1. Search only.
2. Florida completa.
3. Presencia física en Florida.
4. English.
5. Search Partners off.
6. Display expansion off.
7. Horario telefónico publicado.
8. Auto-tagging on.
9. Añadir URL suffix.
10. Añadir negativas globales.

### Paso 3 · Crear campañas en este orden

```text
1. IT_Search_BRAND_Florida
2. IT_Search_HOME_CustomIronwork_Florida
3. IT_Search_DOORS_CustomIronDoors_Florida
4. IT_Search_GATES_CustomIronGates_Florida
5. IT_Search_RAILINGS_CustomIronRailings_Florida
6. IT_Search_FENCING_CustomIronFencing_Florida
7. IT_Search_STAIRS_CustomIronStaircases_Florida
```

### Paso 4 · Control antes de activar

```text
[ ] Cada campaña tiene su propio presupuesto
[ ] Cada campaña apunta a la landing correcta
[ ] Las keywords están en exact match y phrase match
[ ] Las negativas no eliminan búsquedas válidas del propio servicio
[ ] El teléfono aparece en el anuncio y en la landing
[ ] Call asset respeta el horario
[ ] Las conversiones están configuradas
[ ] Auto-tagging está activo
[ ] Florida está configurada con presencia física
[ ] Search Partners y Display expansion están apagados
[ ] Se probó cada URL en móvil
[ ] Se probó cada formulario
[ ] Se verificó que las llamadas lleguen al número correcto
```

---

## 13. Revisión después del lanzamiento

### Primeros 7 días

- Revisar términos de búsqueda diariamente.
- Agregar negativas.
- Confirmar que el presupuesto se distribuye entre campañas.
- Revisar llamadas cortas o irrelevantes.
- Confirmar que Home no está capturando búsquedas específicas de puertas o portones.
- Confirmar que cada landing recibe su servicio correcto.

### Días 8–30

- Revisar llamadas contestadas.
- Revisar duración de llamadas.
- Comparar servicios por calidad, no solo volumen.
- Mover presupuesto desde campañas sin conversaciones hacia servicios con llamadas calificadas.
- No activar broad match todavía.
- No activar Performance Max todavía.

### Regla de decisión

Si una campaña recibe clics pero no genera llamadas ni formularios después de suficientes búsquedas reales, revisar primero:

1. términos de búsqueda;
2. negativas;
3. landing;
4. visibilidad del teléfono;
5. horario de atención;
6. mensaje del anuncio.

No pausar una campaña únicamente por CTR bajo sin revisar la intención y el volumen disponible.

---

## 14. Resultado esperado del primer mes

El primer mes debe producir una lectura clara de:

- qué servicios generan llamadas;
- qué ciudades o condados producen conversaciones útiles;
- qué términos deben convertirse en keywords;
- qué términos deben convertirse en negativas;
- qué landing convierte mejor;
- cuánto cuesta una llamada de calidad;
- si el teléfono es contestado durante el horario publicado.

No se debe prometer una cantidad fija de leads antes de observar estos datos. El objetivo inicial es construir una cuenta medible y separar correctamente marca, Home y cada servicio.
