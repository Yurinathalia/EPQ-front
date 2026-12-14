# Estructura de dependencias/subdependencias (según Excel "PLANTA DE PERSONAL POR AREAS")

Este cambio en la app asume la siguiente jerarquía en la BD (`dependencies.parent_id`):

## Raíces (se seleccionan en el mapa principal)
- **GERENCIA**
  - CONTROL INTERNO
  - CONTROL INTERNO DISCIPLINARIO
  - OFICINA TALENTO (Talento Humano)
- **SUBG DE PLANEACION Y MEJOR INSTIT**
  - OFICINA PLANEACION TECNICA Y AMBIENTAL
  - PLANEACION INSTITUCIONAL
  - LABORATORIO
- **SECRETARIA GENERAL** (sin subdependencias; personal directo)
- **SUBGERENCIA ADMINISTRATIVA Y FINANCIERA**
  - TESORERIA
  - CONTABILIDAD
  - PRESUPUESTO
  - GESTION ADMINISTRATIVA
- **SUBGERENCIA COMERCIALIZACION DE SERVICIOS Y ATENCION AL  CLIENTE**
  - PETICIONES QUEJAS Y RECURSOS
  - FACTURACION Y COBRO PERSUASIVO
- **SUBGERENCIA DE  SERVICIOS PUBLICOS** (sin subdependencias en el Excel; personal directo)

> Nota: los nombres deben coincidir con los de la BD (el front normaliza acentos/mayúsculas para buscar, pero el `parent_id` es lo que define la jerarquía).

## Cómo aplicar en la base de datos
1. Ejecuta el script `docs/dependencies-structure.sql` sobre la BD del backend (ajusta nombres de tabla/columnas si tu esquema difiere: `dependencies(id,name,parent_id,active)`, `employees(document_number,dependency_id)`).
2. Verifica que cada empleado tenga `dependency_id` apuntando a la subdependencia/área que le corresponde.
3. La app (front) ya:
   - muestra las subdependencias como mapa mental y permite desplegar niveles hijos;
   - abre la lista de empleados por subdependencia;
   - hace fallback por nombre si el endpoint por id devuelve vacío.

## Importante (limitación de este entorno)
Este workspace solo contiene el **frontend**. No tengo acceso a la BD/Backend en ejecución, por eso no puedo ejecutar el SQL directamente. El script queda listo para que lo ejecute quien tenga acceso a la BD.
