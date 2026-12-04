# Implementación de Dashboard Operador y Lógica de Asignación de Celdas

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar el Dashboard del Operador (Opción 2 - Mapa de Celdas) y la lógica de asignación inteligente basada en permanencia.

**Architecture:** Hexagonal (Frontend: Dashboard con mapa visual. Backend: Lógica de asignación en `api/operador/sedes`).

**Tech Stack:** Next.js 14+, MapLibre, Tailwind CSS, Prisma ORM.

**Spec:** Documentación técnica de flujos FT-09 y FT-11 en `locify-wheat.vercel.app`.

## Global Constraints
- **Multi-tenancy:** Todo acceso filtrado por sede del operador.
- **Modo Demo:** Persistencia mock robusta si `DEMO_MODE=true`.
- **UI:** Español (es-CO).
- **Seguridad:** Rutas protegidas bajo autenticación de operador.

## Review Focus
1. **Asignación en zona incorrecta:** ¿Qué pasa si la zona frontal está llena y el operador intenta asignar un Exprés al fondo? (Debe permitirlo pero alertar).
2. **Concurrencia:** ¿Dos operadores pueden intentar asignar la misma celda al mismo tiempo? (El sistema debe lanzar error 409).
3. **Persistencia:** ¿El estado de las celdas persiste tras refrescar la página?
4. **Resiliencia:** ¿Qué sucede si el backend está caído en el Dashboard del Operador? (Debe cargar mocks).
5. **Usabilidad:** ¿El mapa es usable en móviles?

---

### Task 1: Backend - Endpoint de Mapa de Celdas

**Files:**
- Modify: `services/admin-api/src/interfaces/http/routes/sedes.ts`
- Test: `services/admin-api/tests/sedes.test.ts`

**Interfaces:**
- Produces: `GET /api/operador/sedes/:id/mapa` -> `{ celdas: { id: string, estado: 'LIBRE'|'OCUPADA', zona: 'A'|'B', vehiculo?: string }[] }`

- [ ] **Step 1: Implementar endpoint con lógica de zonificación.**
- [ ] **Step 2: Probar con mock data en backend.**

### Task 2: Frontend - Componente Mapa de Celdas (Dashboard Operador)

**Files:**
- Create: `apps/web-cliente/src/components/operador/GridMapaCeldas.tsx`
- Modify: `apps/web-cliente/src/app/operador/dashboard/page.tsx`

**Interfaces:**
- Consumes: `GET /api/operador/sedes/:id/mapa`
- Produces: Visualización de grid, colores por estado, acciones de Check-in.

- [ ] **Step 1: Crear componente Grid.**
- [ ] **Step 2: Integrar con Dashboard Operador.**

### Task 3: Lógica de Asignación Inteligente (FT-11)

**Files:**
- Modify: `services/admin-api/src/application/use-cases/asignarCelda.ts`

- [ ] **Step 1: Implementar algoritmo.**
    - `si modalidad === 'EXPRES' buscar en Zona A -> si no, buscar en Zona B.`
    - `si modalidad === 'GARANTIZADA' buscar en Zona B -> si no, buscar en Zona A.`
- [ ] **Step 2: Probar casos borde.**

---

**Plan complete. Please review the plan. Does it capture what you want?** (I recommend Native execution since this logic is highly coupled to your existing `admin-api` and frontend integration).
