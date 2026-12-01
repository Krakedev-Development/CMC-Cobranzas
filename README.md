<div align="center">
  <img src="./public/assets/clear-minds-consultores-transparent.png" alt="Clear Minds Consultores" width="260" />

  # CMC Cobranzas — Frontend Web

  **Plataforma Ejecutiva de Gestión de Cartera, Cobranzas, Conciliación Bancaria y Reportes Financieros**

  [![React](https://img.shields.io/badge/React-19.0-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
  [![Vite](https://img.shields.io/badge/Vite-8.3-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
  [![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
  [![ExcelJS](https://img.shields.io/badge/ExcelJS-4.4-217346?style=for-the-badge&logo=microsoftexcel&logoColor=white)](https://github.com/exceljs/exceljs)

</div>

---

## Descripción General

**CMC Cobranzas** es la aplicación web oficial de **Clear Minds Consultores** para la administración integral del ciclo de cobranza académica y empresarial. Centraliza el control de clientes, programas educativos, deudas diferidas en cuotas, validación de comprobantes bancarios mediante OCR, conciliación bancaria y generación de reportes ejecutivos auditados en **Excel (.xlsx)** y **PDF**.

---

## Funcionalidades Principales

| Módulo | Capacidades Clave |
| :--- | :--- |
| **Gestión de Cartera y Cuotas** | Registro de ventas al contado o diferidas (`1, 2, 3, 6, 9, 12` meses) con día de corte configurable, cálculo exacto sobre **Precio Acordado**, proyección de vencimientos y detección automática de mora por cuota. |
| **Cobranzas y Comprobantes OCR** | Registro de abonos y cuotas con carga de comprobantes bancarios, lectura inteligente asistida por OCR, validación contra saldo pendiente y emisión de recibos oficiales. |
| **Exportación Ejecutiva (Excel & PDF)** | Libros nativos `.xlsx` multi-pestaña (`Detalle` + `Resumen Ejecutivo`) con fórmulas vivas (`=SUM`), formato contable `@` para cédulas, carga diferida (*lazy loading*) de `exceljs`, cronograma detallado en columna `Fechas de Cuotas`, progreso de cuotas pagadas y PDF responsivo con plan de pagos individual. |
| **Conciliación Bancaria y Flujo** | Cruce automático y manual de movimientos bancarios, semáforo de estados (`en_comprobacion`, `parcial`, `pagada`, `anulada`) y proyección semanal de flujo de efectivo. |
| **Facturación y Auditoría** | Trazabilidad completa de acciones de usuarios, roles y permisos granulares, y emisión de documentos tributarios. |

---

## Stack Tecnológico

- **Core:** React 19, TypeScript 5.9, Vite 8
- **Estilos e Interfaz:** Tailwind CSS v4, Lucide Icons, Motion
- **Reportes:** ExcelJS 4.4 (carga dinámica bajo demanda) e impresión PDF corporativa
- **Calidad de Código:** ESLint 9, Prettier, TypeScript strict check

---

## Requisitos Previos

- **Node.js:** v22 LTS o superior
- **Gestor de paquetes:** `pnpm` (recomendado) o `npm`
- **Backend activo:** `CMC-Cobranzas-Backend` ejecutándose localmente (`http://localhost:3000`) o en el entorno configurado

---

## Instalación y Uso Local

1. **Clonar el repositorio y cambiar a la rama de desarrollo:**
   ```bash
   git clone https://github.com/Krakedev-Development/CMC-Cobranzas.git
   cd CMC-Cobranzas
   git checkout develop
   ```

2. **Instalar dependencias:**
   ```bash
   pnpm install
   # o con npm:
   npm install
   ```

3. **Configurar variables de entorno:**
   Crea o ajusta tu archivo `.env` local (por ejemplo, apuntando a la API de desarrollo):
   ```env
   VITE_API_URL=http://localhost:3000/api/v1
   ```

4. **Iniciar el servidor de desarrollo:**
   ```bash
   npm run dev
   ```
   La aplicación quedará disponible en `http://localhost:5173`.

---

## Scripts Disponibles

| Comando | Descripción |
| :--- | :--- |
| `npm run dev` | Inicia el servidor de desarrollo Vite en el puerto `5173`. |
| `npm run build` | Genera el paquete optimizado de producción en `dist/`. |
| `npm run preview` | Previsualiza localmente la compilación de producción. |
| `npm run lint` | Ejecuta ESLint con corrección automática sobre `src/`. |
| `npm run format` | Formatea el código fuente con Prettier. |
| `npx tsc --noEmit` | Verifica el tipado estricto de TypeScript sin emitir archivos. |

---

## Estructura del Proyecto

```text
CMC-Cobranzas/
├── public/
│   └── assets/                  # Logotipos corporativos oficiales (Clear Minds)
├── src/
│   ├── components/              # Componentes reutilizables, modales y layout
│   ├── context/                 # Estado global financiero (AppContext)
│   ├── data/                    # Datos semilla y catálogos iniciales
│   ├── services/                # Cliente HTTP y comunicación con el Backend API
│   ├── types/                   # Definiciones TypeScript de dominio
│   ├── utils/
│   │   ├── executive-exporter.ts # Generador corporativo ExcelJS (.xlsx) y PDF
│   │   ├── ecuadorian-id.validator.ts
│   │   └── bank-badge.tsx
│   └── views/                   # Vistas de negocio (Deudas, Clientes, Cobros, Conciliación, Reportes)
├── deploy/                      # Configuración Nginx y scripts de despliegue VPS
├── Dockerfile
└── package.json
```

---

## Flujo de Ramas (GitFlow)

| Rama | Propósito |
| :--- | :--- |
| `main` | **Producción / Despliegue.** Reservada exclusivamente para versiones estables aprobadas. |
| `develop` | **Desarrollo Principal.** Rama activa de integración diaria y pruebas funcionales. |
| `feature/*` / `refactor/*` | Ramas puntuales por historia de usuario antes de integrarse a `develop`. |

---

<div align="center">
  Desarrollado para <strong>Clear Minds Consultores</strong> · Proyecto <strong>CMC Cobranzas</strong>
</div>
