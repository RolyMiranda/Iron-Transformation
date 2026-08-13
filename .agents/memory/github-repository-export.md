---
name: GitHub repository export
description: Límites prácticos del proxy al subir repositorios completos mediante la API GitHub.
---

Para exportar un proyecto completo a un repositorio GitHub vacío, primero crear un
commit inicial mediante Contents API; la Git Database API devuelve 409 mientras
el repositorio no tenga ningún commit. Después se puede crear un árbol completo
con blobs y actualizar `main`.

El proxy impone límites propios además de los de GitHub: blobs grandes enviados
como base64 pueden devolver 413 y ráfagas de solicitudes pueden devolver 429.

**Why:** una carga paralela de blobs encontró ambos límites; los assets originales
grandes no son necesarios para el runtime cuando ya están excluidos del contexto
Docker.

**How to apply:** excluir archivos de trabajo grandes que no formen parte del
despliegue, cargar blobs con una cadencia inferior a 10 solicitudes por segundo,
reintentar 429 respetando `Retry-After` y verificar el árbol remoto después del
commit.