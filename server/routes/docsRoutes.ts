import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { dump as dumpYaml } from 'js-yaml';
import { generateOpenAPIDocument } from '../../src/shared/openapi';

const router = Router();

// Generate OpenAPI document once at startup
const openApiDocument = generateOpenAPIDocument();

// Serve Swagger UI
router.use('/', swaggerUi.serve);
router.get('/', swaggerUi.setup(openApiDocument, {
  customCss: `
    .swagger-ui .topbar { display: none; }
    .swagger-ui .info { margin: 20px 0; }
    .swagger-ui .scheme-container { background: #f8f9fa; padding: 15px; border-radius: 5px; }
  `,
  customSiteTitle: 'ScreenLog API Documentation',
  customfavIcon: '/favicon.svg',
  swaggerOptions: {
    persistAuthorization: true,
    displayRequestDuration: true,
    filter: true,
    showExtensions: true,
    showCommonExtensions: true,
  },
}));

// Raw OpenAPI JSON endpoint
router.get('/openapi.json', (_req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.json(openApiDocument);
});

// OpenAPI YAML endpoint
router.get('/openapi.yaml', (_req, res) => {
  res.setHeader('Content-Type', 'application/x-yaml');
  res.send(dumpYaml(openApiDocument));
});

export { router as docsRoutes };