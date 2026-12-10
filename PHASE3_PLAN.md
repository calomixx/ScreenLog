# Phase 3 Plan: Backend Architecture & CI/CD

## Estado actual
- ✅ Frontend: Arquitectura modular (Fase 2 completa)
- ✅ Tests unitarios: 54 tests pasando
- ✅ Build: Funcionando
- ⚠️ Backend: `routes.ts` monolítico (3149 líneas) - necesita modularización
- ⚠️ CI/CD: No configurado

---

## Phase 3.1: Backend Modularization (1-2 días)

### Objetivo
Dividir `server/routes.ts` (3149 líneas) en módulos mantenibles.

### Estructura objetivo
```
server/
├── routes/
│   ├── index.ts              # Entry point, monta sub-routers
│   ├── shared.ts             # Utilidades compartidas (rate limiters, helpers)
│   ├── authRoutes.ts         # /auth/*
│   ├── mediaRoutes.ts        # /media/*
│   ├── libraryRoutes.ts      # /me/library/*
│   ├── communityRoutes.ts    # /community/*
│   ├── testimonialRoutes.ts  # /testimonials/*
│   ├── contactRoutes.ts      # /contact/*
│   ├── settingsRoutes.ts     # /settings/*
│   ├── adminRoutes.ts        # /admin/*
│   ├── ownerRoutes.ts        # /owner/*
│   └── aiRoutes.ts           # /ai/*
├── services/
│   ├── authService.ts
│   ├── mediaService.ts
│   ├── libraryService.ts
│   ├── communityService.ts
│   ├── adminService.ts
│   └── aiService.ts
├── middleware/
│   ├── auth.ts
│   ├── rateLimit.ts
│   └── validation.ts
├── routes.ts                 # Entry point (delegates to routes/index.ts)
├── store.ts
├── security.ts
├── firebase.ts
├── firebase-auth.ts
├── firebase-rest-auth.ts
├── firebase-admin.ts
├── firestore-users.ts
├── firestore.ts
├── cinematch.ts
└── server.ts
```

### Pasos
1. **Crear `server/routes/index.ts`** - Monta sub-routers
2. **Extraer `server/routes/authRoutes.ts`** - Login, register, google, logout, firebase-token, link-firebase, change-password
3. **Extraer `server/routes/mediaRoutes.ts`** - CRUD media, lookup, trailer, similar
4. **Extraer `server/routes/libraryRoutes.ts`** - GET/PUT/DELETE /me/library
5. **Extraer `server/routes/communityRoutes.ts`** - Reviews, likes, stats
6. **Extraer `server/routes/adminRoutes.ts`** - Users, sync, settings, moderation, tickets, history
7. **Actualizar `server/routes.ts`** - Delegar a sub-routers
8. **Verificar**: `tsc --noEmit`, `npm run build`, `vitest run`

---

## Phase 3.2: Shared Zod Schemas (0.5 día)

### Objetivo
Single source of truth para validación frontend + backend.

### Archivo
`src/shared/schemas.ts` - Esquemas Zod compartidos:
- `mediaFormSchema`
- `userReviewSchema`
- `registerSchema`
- `loginSchema`
- `mediaLookupSchema`
- `cineMatchRequestSchema`

### Uso
```typescript
// Frontend
import { mediaFormSchema } from '@/shared/schemas';

// Backend
import { mediaFormSchema } from '../src/shared/schemas';
```

---

## Phase 3.3: Service Layer (1 día)

### Objetivo
Lógica de negocio fuera de rutas, testeable independientemente.

### Servicios
| Servicio | Responsabilidad |
|----------|-----------------|
| `authService.ts` | Login, register, google, firebase, password, sessions |
| `mediaService.ts` | CRUD media, lookup TMDB/Jikan, trailer |
| `libraryService.ts` | CRUD library, status, sync, backup |
| `communityService.ts` | Reviews, likes, stats |
| `adminService.ts` | Users, moderation, tickets, settings |
| `aiService.ts` | Assistant, CineMatch recommendations |

---

## Phase 3.4: OpenAPI/Swagger (0.5 día)

### Herramientas
- `@asteasolutions/zod-to-openapi` - Genera spec desde Zod
- `swagger-ui-express` - UI interactiva

### Endpoint
`GET /api/openapi.json` → Spec OpenAPI 3.0
`GET /api/docs` → Swagger UI

---

## Phase 3.5: CI/CD Pipeline (1 día)

### GitHub Actions
```yaml
# .github/workflows/ci.yml
on: [push, pull_request]
jobs:
  lint-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20', cache: 'npm' }
      - run: npm ci
      - run: npm run lint
      - run: npx tsc --noEmit
      - run: npm test -- --run
      - run: npm run build
  deploy:
    needs: lint-test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci && npm run build
      - uses: firebase/hosting-action@v1
```

---

## Phase 3.6: Observabilidad (0.5 día)

### Stack
- **Sentry** - Error tracking (frontend + backend)
- **Vercel Analytics / Plausible** - Web vitals
- **Structured logs** - Pino en backend

---

## Estimación total: ~5-6 días

### Prioridad
1. **Modularización backend** (bloquea todo lo demás)
2. **Schemas compartidos** (elimina duplicación)
3. **Service layer** (mejora testabilidad)
4. **CI/CD** (automatiza calidad)
4. **OpenAPI** (documentación viva)
5. **Observabilidad** (producción)

---

## Próximo paso inmediato
¿Empezamos por **3.1 Backend Modularization**? Es la base para todo lo demás.