# Sartorial Prestige — Backend API

### API REST Empresarial para Gestión de Boutique de Alta Confección, POS, E-commerce y Asesoría con Inteligencia Artificial

[![NestJS](https://img.shields.io/badge/NestJS-v11-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)](https://nestjs.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-v5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![TypeORM](https://img.shields.io/badge/TypeORM-FE0803?style=for-the-badge&logo=typeorm&logoColor=white)](https://typeorm.io/)
[![Swagger](https://img.shields.io/badge/Swagger-OpenAPI-85EA2D?style=for-the-badge&logo=swagger&logoColor=black)](https://swagger.io/)
[![Google Gemini](https://img.shields.io/badge/Google%20Gemini-GenAI-8E75B2?style=for-the-badge&logo=google&logoColor=white)](https://ai.google.dev/)

---

Servidor **API REST** de **Sartorial Prestige**, diseñado para la administración integral, punto de venta físico (POS), comercio electrónico y asesoría inteligente de una boutique de ropa formal y semiformal ya confeccionada.

> **Repositorio Frontend complementario:** [frontend_sis257_sartorial](https://github.com/ArielCusipumaOrtega/frontend_sis257_sartorial)
>
> **Despliegue en Producción (Render):**
> - **Aplicación Web (Frontend)**: [https://frontend-sis257-sartorial.onrender.com](https://frontend-sis257-sartorial.onrender.com)
> - **API REST (Backend)**: [https://backend-sis257-sartorial.onrender.com/api/v1](https://backend-sis257-sartorial.onrender.com/api/v1)
> - **Documentación Swagger**: [https://backend-sis257-sartorial.onrender.com/api/docs](https://backend-sis257-sartorial.onrender.com/api/docs)
>
> *(Nota: en el plan gratuito de Render el servidor entra en reposo tras 15 min de inactividad; la primera solicitud puede tardar ~30–50 s en despertar).*

---

## Tabla de Contenidos

- [Características Principales](#características-principales)
- [Arquitectura del Servidor](#arquitectura-del-servidor)
- [Módulos de Negocio](#módulos-de-negocio)
- [Modelo de Datos (19 Tablas)](#modelo-de-datos-19-tablas)
- [Estructura del Proyecto](#estructura-del-proyecto)
- [Instalación y Configuración](#instalación-y-configuración)
- [Ejecución con Docker](#ejecución-con-docker)
- [Endpoints Principales y Documentación Swagger](#endpoints-principales-y-documentación-swagger)
- [Credenciales de Prueba](#credenciales-de-prueba)
- [Información Académica](#información-académica)

---

## Características Principales

1. **Autenticación JWT y Control de Acceso Basado en Roles (RBAC)**:
   - Estrategia `Passport JWT` con contraseñas cifradas mediante `bcryptjs`.
   - Guards personalizados (`JwtAuthGuard`, `OptionalJwtAuthGuard`, `RolesGuard`) y decoradores (`@Roles()`, `@CurrentUser()`).
   - Mapeo relacional `1:1` entre `Usuario` y `Cliente` para trazabilidad de pedidos online.
2. **Gestión de Catálogo y Combos/Outfits de Alta Sastrería**:
   - Control de prendas con atributos especializados: talla formal (`36R`–`44R`, calzado `39`–`44`), color, paño/material, corte (*Slim Fit*, *Tailored Fit*, *Classic Fit*, *Modern Fit*) y género.
   - Soporte para **Outfits y Combos Completos** (`combo_productos`) con descuento atómico del stock de cada prenda componente al realizarse una venta.
   - Carga validada de imágenes mediante Multer (`POST /api/v1/productos/upload-image`) restringida por MIME type, extensión (`.jpg`, `.jpeg`, `.png`, `.webp`) y tamaño máximo de 2 MB.
3. **Punto de Venta (POS), Compras y Arqueo de Caja**:
   - Transacciones de venta con múltiples métodos de pago (`Efectivo`, `Tarjeta`, `QR Simple`, `Transferencia`), control de stock y cálculo de descuentos vigentes.
   - Gestión de turnos de caja (`cajas`) con fondo inicial, acumulación de ventas por canal y cierre con conciliación de sobrante/faltante.
   - Abastecimiento mediante módulo de compras a proveedores con incremento automático de inventario.
4. **Logística de Delivery y Ficha Antropométrica**:
   - Seguimiento de entregas con planchado al vapor y portatrajes (`Pendiente` → `En Preparación` → `En Camino` → `Entregado` / `Cancelado`).
   - Registro de las 9 medidas anatómicas del cliente (`medidas_cliente`): pecho, cuello, hombro, manga, cintura, cadera, tiro, entrepierna y bastas.
5. **Asesor de Estilo Virtual con Google Gemini (`@google/genai`)**:
   - Servicio conversacional respaldado por `gemini-3.8-flash-lite` (con fallback dinámico) con *grounding* estricto sobre el inventario real en PostgreSQL y consideración de las medidas del cliente.
6. **Generación de Documentos PDF, Reportes Excel y Analítica SQL**:
   - Tickets térmicos de 80mm con código QR (`pdfkit` + `qrcode`) y recibos/facturas A4.
   - Exportación de reportes de ventas e inventario en formato `.xlsx` (`exceljs`).
   - Consultas agregadas mensuales mediante SQL nativo (`DATE_TRUNC` / `EXTRACT`).
7. **Estándares de Ingeniería, Soft Delete y Auditoría**:
   - Borrado lógico (`@DeleteDateColumn` en `fecha_eliminacion`) con endpoints de restauración (`PATCH /api/v1/:modulo/:id/restaurar`).
   - Paginación estandarizada server-side (`PaginationDto`: `page`, `limit`, `search`, `sortBy`, `sortOrder`, `conInactivos`).
   - Filtro global de excepciones ([http-exception.filter.ts](src/common/filters/http-exception.filter.ts)) e interceptor de telemetría HTTP ([response.interceptor.ts](src/common/interceptors/response.interceptor.ts)).
   - Bitácora de auditoría (`auditorias`) y seeder automatizado en el arranque (`SeederService`) con 55 prendas de catálogo y datos iniciales.

---

## Arquitectura del Servidor

```
┌──────────────────────────────────────────────────────────┐
│            Cliente Frontend SPA (Vue 3 + Vite)           │
└────────────────────────────┬─────────────────────────────┘
                             │ REST JSON / JWT Bearer
                             ▼
┌──────────────────────────────────────────────────────────┐
│                  API REST NestJS 11                      │
│   Global Prefix: /api/v1  |  Swagger Docs: /api/docs     │
│   ValidationPipe · HttpExceptionFilter · Interceptors    │
└─────────────┬──────────────────────────────┬─────────────┘
              │ TypeORM / ACID SQL           │ @google/genai
              ▼                              ▼
┌───────────────────────────┐   ┌──────────────────────────┐
│  PostgreSQL (19 Tablas)   │   │  Google Gemini GenAI API │
└───────────────────────────┘   └──────────────────────────┘
```

---

## Módulos de Negocio

| Módulo | Ruta Base | Responsabilidad |
|:---|:---|:---|
| `auth` | `/api/v1/auth` | Login, registro de clientes, perfil actual y emisión de tokens JWT |
| `roles` / `usuarios` | `/api/v1/roles`, `/api/v1/usuarios` | Administración de roles RBAC y cuentas del sistema |
| `clientes` / `medidas-cliente` | `/api/v1/clientes`, `/api/v1/medidas-cliente` | Padrón de clientes y ficha antropométrica de sastrería |
| `categorias` / `marcas` / `proveedores` | `/api/v1/categorias`, `/api/v1/marcas`, `/api/v1/proveedores` | Catálogos maestros y abastecedores textiles |
| `productos` / `combos` | `/api/v1/productos`, `/api/v1/combos` | Gestión de prendas, subida de imágenes y outfits combinados |
| `promociones` | `/api/v1/promociones` | Descuentos estacionales por rango de fechas |
| `compras` | `/api/v1/compras` | Registro de lotes de compra y reposición de stock |
| `ventas` / `deliveries` | `/api/v1/ventas`, `/api/v1/deliveries` | Ventas POS/online, estadísticas mensuales y seguimiento de envíos |
| `cajas` | `/api/v1/cajas` | Apertura, seguimiento de ventas y arqueo/cierre de turnos |
| `metodos-pago` / `pagos` | `/api/v1/metodos-pago`, `/api/v1/pagos` | Gestión de medios de cobro y pagos liquidados |
| `reportes-documentos` | `/api/v1/documentos` | Generación de tickets PDF, facturas A4 y reportes Excel |
| `asesor-estilo` | `/api/v1/asesor-estilo` | Recomendaciones de etiqueta formal con Google Gemini AI |
| `auditoria` | `/api/v1/auditoria` | Registro y consulta de trazabilidad de operaciones |
| `seeders` | *(arranque)* | Carga inicial idempotente de roles, usuarios, catálogos y 55 prendas |

---

## Modelo de Datos (19 Tablas)

| N° | Tabla | Descripción | Relaciones Principales |
|:---|:---|:---|:---|
| 1 | `roles` | Roles del sistema (`ADMIN`, `VENDEDOR`, `CLIENTE`) | 1:N con `usuarios` |
| 2 | `usuarios` | Credenciales cifradas y acceso de usuarios | N:1 con `roles`, 1:1 con `clientes` |
| 3 | `clientes` | Datos del cliente, CI/NIT y preferencias | 1:1 con `usuarios`, 1:N con `ventas` y `medidas_cliente` |
| 4 | `medidas_cliente` | Ficha antropométrica de 9 medidas y tipo de corte | N:1 con `clientes` |
| 5 | `categorias` | Clasificación de prendas y calzado | 1:N con `productos` |
| 6 | `marcas` | Firmas de alta confección | 1:N con `productos` |
| 7 | `proveedores` | Casas textiles e importadoras | 1:N con `productos` y `compras` |
| 8 | `promociones` | Campañas de descuento con fechas de vigencia | 1:N con `productos` |
| 9 | `productos` | Prendas con SKU, talla, paño, corte, stock y precio | N:1 con `categorias`, `marcas`, `proveedores`, `promociones` |
| 10 | `combo_productos` | Prendas integrantes de outfits y looks completos | N:1 con `productos` (combo e ítem) |
| 11 | `compras` | Cabecera de abastecimiento a proveedores | N:1 con `proveedores` y `usuarios`, 1:N con `detalles_compra` |
| 12 | `detalles_compra` | Líneas de prendas adquiridas | N:1 con `compras` y `productos` |
| 13 | `ventas` | Transacciones POS y pedidos web | N:1 con `clientes`, `usuarios`, `cajas` |
| 14 | `detalles_venta` | Prendas vendidas por transacción | N:1 con `ventas` y `productos` |
| 15 | `metodos_pago` | Efectivo, Tarjeta, QR Simple, Transferencia | 1:N con `pagos` |
| 16 | `pagos` | Cobros registrados por venta | N:1 con `ventas` y `metodos_pago` |
| 17 | `cajas` | Turnos de caja, montos y conciliación | N:1 con `usuarios`, 1:N con `ventas` |
| 18 | `deliveries` | Control logístico de envíos con planchado | 1:1 con `ventas` |
| 19 | `auditorias` | Bitácora histórica de eventos del sistema | N:1 opcional con `usuarios` |

---

## Estructura del Proyecto

```text
backend_sis257_sartorial/
├── src/
│   ├── asesor-estilo/          # Módulo GenAI Asesor de Estilo (Google Gemini)
│   ├── auditoria/              # Bitácora de auditoría del sistema
│   ├── auth/                   # JWT, Passport, Guards RBAC y Decoradores
│   ├── cajas/                  # Apertura, arqueo y cierre de caja
│   ├── categorias/             # Categorías de vestir
│   ├── clientes/               # Gestión de clientes
│   ├── common/                 # PaginationDto, HttpExceptionFilter e Interceptores
│   ├── compras/                # Módulo de abastecimiento
│   ├── detalles-compra/        # Entidad de detalle de compra
│   ├── detalles-venta/         # Entidad de detalle de venta
│   ├── marcas/                 # Firmas internacionales de confección
│   ├── medidas-cliente/        # Medidas antropométricas de sastrería
│   ├── metodos-pago/           # Catálogo de medios de pago
│   ├── pagos/                  # Registro de liquidaciones
│   ├── productos/              # Prendas, carga de imágenes y combos/outfits
│   ├── promociones/            # Descuentos estacionales
│   ├── proveedores/            # Proveedores textiles
│   ├── reportes-documentos/    # PDFKit (tickets/facturas) y ExcelJS
│   ├── roles/                  # Gestión de roles
│   ├── seeders/                # Seeder inicial automatizado (55 prendas)
│   ├── usuarios/               # Gestión de usuarios
│   ├── ventas/                 # Ventas POS/web y módulo de deliveries
│   ├── app.module.ts           # Configuración raíz y TypeORM
│   └── main.ts                 # Bootstrap NestJS, Swagger y archivos estáticos
├── uploads/                    # Imágenes locales del catálogo de prendas
├── .env.example                # Plantilla de variables de entorno
├── Dockerfile                  # Imagen Docker de producción
├── nest-cli.json               # Configuración Nest CLI
├── package.json                # Dependencias y scripts
└── tsconfig.json               # Configuración TypeScript
```

---

## Instalación y Configuración

### Requisitos Previos

- **Node.js** `>= 18`
- **PostgreSQL** `>= 14`
- **npm** `>= 9`

### 1. Clonar el repositorio e instalar dependencias

```bash
git clone https://github.com/ArielCusipumaOrtega/backend_sis257_sartorial.git
cd backend_sis257_sartorial
npm install
```

### 2. Crear la base de datos en PostgreSQL

```sql
CREATE DATABASE sis257_sartorial ENCODING 'UTF8';
```

### 3. Configurar variables de entorno

Copie `.env.example` a `.env` y complete sus credenciales:

```env
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=su_password
DB_NAME=sis257_sartorial
JWT_SECRET=su_clave_secreta_jwt
GEMINI_API_KEY=su_api_key_de_google_gemini
GEMINI_MODEL=gemini-3.8-flash-lite
```

### 4. Ejecutar el servidor

```bash
# Modo desarrollo con recarga automática
npm run start:dev

# Compilar y ejecutar en producción
npm run build
npm run start:prod
```

Al iniciar por primera vez, `SeederService` poblará automáticamente las tablas base, roles, usuarios de prueba, categorías, marcas, proveedores, promociones, 55 prendas y outfits completos.

---

## Ejecución con Docker

```bash
docker build -t sartorial-backend .
docker run -p 3000:3000 --env-file .env sartorial-backend
```

---

## Pruebas Unitarias e Integración Continua (Jest & GitHub Actions)

El proyecto cuenta con **25 suites de pruebas unitarias (103 tests)** desarrolladas con **Jest** y `@nestjs/testing`, cubriendo todos los servicios de negocio, guards RBAC, estrategia JWT, filtros de excepciones, interceptores, paginación, transacciones de ventas/compras, asesor IA y generación de PDF/Excel.

```bash
# Ejecutar todas las pruebas unitarias
npm test

# Ejecutar en modo observación
npm run test:watch

# Ejecutar con reporte de cobertura
npm run test:cov

# Ejecutar en modo CI (usado en GitHub Actions)
npm run test:ci
```

El flujo de **GitHub Actions** ([.github/workflows/ci.yml](.github/workflows/ci.yml)) se ejecuta automáticamente en cada `push` y `pull_request` hacia `main` o `develop`, validando la instalación limpia (`npm ci`), las pruebas unitarias con cobertura (`npm run test:ci`), la compilación de producción (`npm run build`) y la publicación del reporte de cobertura como artefacto.

---

## Endpoints Principales y Documentación Swagger

Con el servidor activo, la API y su documentación interactiva quedan disponibles en:

- **Base URL API REST**: `http://localhost:3000/api/v1`
- **Swagger OpenAPI UI**: `http://localhost:3000/api/docs`
- **Recursos estáticos (imágenes)**: `http://localhost:3000/uploads/<archivo>`

---

## Credenciales de Prueba

Generadas automáticamente por el seeder inicial:

| Rol | Nombre | Usuario | Contraseña |
|:---|:---|:---|:---|
| **ADMIN** | Ariel Cusipuma Ortega | `admin` | `admin123` |
| **VENDEDOR** | Mauricio Castillo | `vendedor1` | `vend123` |
| **CLIENTE** | Carlos Roca | `cliente1` | `client123` |

---

## Información Académica

- **Asignatura**: SIS257 — Desarrollo de Aplicaciones Internet II
- **Estudiante**: Ariel Cusipuma Ortega
- **Docente**: Ing. Esnor Noel Enrique Vaca Moreno
- **Universidad**: Universidad Mayor, Real y Pontificia de San Francisco Xavier de Chuquisaca
- **Proyecto**: Sartorial Prestige — Backend API REST
