---
sidebar_position: 4
title: Diagramas de Flujos Críticos
---

# Flujos Críticos de LOCIFY

Este documento muestra visualmente cómo interactúan los actores (Conductor, Operador, Admin) con el sistema en las operaciones más importantes del negocio.

## 1. Flujo de Reserva y Pago (B2C)
```mermaid
flowchart TD
    A([Inicio]) --> B[/Conductor busca sede/]
    B --> C[Aplica filtros]
    C --> D{"¿Vehículo<br/>registrado?"}
    D -->|Sí| E[Selecciona<br/>vehículo]
    D -->|No| F[/"Agregar<br/>vehículo"/]
    E --> G[Elige modalidad]
    F --> G
    G --> H{"¿Paga<br/>anticipado?"}
    H -->|Sí| I["Procesar<br/>pago"]
    I --> J{"¿Pago<br/>Exitoso?"}
    J -->|No| K[Mostrar error]
    J -->|Sí| L[Generar QR]
    H -->|No| L
    L --> M([Fin])
```

## 2. Flujo de Check-in y Check-out (Operación Física)
```mermaid
flowchart TD
    A([Inicio - Llegada]) --> B[/"Conductor<br/>muestra QR"/]
    B --> C[Operador<br/>escanea QR]
    C --> D{¿QR<br/>Válido?}
    D -->|No| E["Denegar<br/>acceso"]
    E --> F([Fin])
    D -->|Sí| G["Activar estado<br/>EN_USO"]
    G --> H["Iniciar<br/>cronómetro"]
    H --> I[Transcurre tiempo]
    I --> J[Operador solicita<br/>Check-out]
    J --> K["Calcular<br/>tiempo total"]
    K --> L{¿Cobro<br/>automático?}
    L -->|Sí| M["Procesar pago<br/>automático"]
    L -->|No| N[Cobrar manual]
    M --> O[Marcar COMPLETADA]
    N --> O
    O --> P["Generar<br/>penalidad"]
    P --> Q([Fin])
```

## 3. Flujo de Onboarding KYB (Registro de Operadores)
```mermaid
flowchart TD
    A(["Inicio - Operador"]) --> B{"¿Cuenta<br/>activa?"}
    B -->|No| C["Registro operador"]
    C --> D["Cargar<br/>documentos"]
    D --> E["Registrar<br/>pólizas"]
    E --> F["Crear sede"]
    F --> G["Capacidad y<br/>características"]
    G --> H["Cargar fotos"]
    H --> I{"¿Validar?"}
    I -->|No| J[Corregir errores]
    J --> I
    I -->|Válido| K["Enviar para<br/>revisión"]
    B -->|Sí| L["Acceso denegado"]
    K --> M[Admin revisa]
    M --> N{"¿Cumple<br/>normas?"}
    N -->|Sí| O["Admin aprueba"]
    O --> P[Sede visible]
    P --> Q([Fin])
    N -->|No| R[Admin rechaza]
    R --> S[/Notificar rechazo/]
    S --> T([Fin])
```

## 4. Flujo de Cancelación y Reembolso
```mermaid
flowchart TD
    A([Inicio]) --> B[/Solicita<br/>cancelación/]
    B --> C[Calcula tiempo]
    C --> D{¿Tiempo<br/>> 3h?}
    D -->|Sí| E[Reembolso 100%]
    D -->|No| F{¿Tiempo entre<br/>1h y 3h?}
    F -->|Sí| G[Reembolso 50%]
    F -->|No| H{¿Tiempo<br/>< 1h?}
    H -->|Sí| I[Reembolso 0%]
    E --> J[Solicitar<br/>reembolso]
    G --> J
    I --> K[Cancelación sin<br/>reembolso]
    J --> L[Estado CANCELADA]
    K --> L
    L --> M([Fin])
```

## 5. Flujo de Configuración del Motor de Reglas
```mermaid
flowchart TD
    A([Inicio]) --> B[/Acceso a<br/>Configuración/]
    B --> C{¿Tipo de regla?}
    C -->|Penalidades| D[Configurar montos<br/>por sobretiempo]
    C -->|Políticas| E[Configurar tiempos<br/>de gracia]
    C -->|Tarifas| F[Configurar costos<br/>por modalidad]
    D --> G[Backend valida]
    E --> G
    F --> G
    G --> H[Aplicar<br/>versionamiento]
    H --> I([Fin])
```
