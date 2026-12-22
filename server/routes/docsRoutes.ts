import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { generateOpenAPIDocument } from '../shared/openapi';

const router = Router();

// Generate OpenAPI document
const openApiDocument = generateOpenAPIDocument();

// Serve Swagger UI
router.use('/', swaggerUi.serve);
router.get('/', swaggerUi.setup(undefined, {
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
router.get('/openapi.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.json(generateOpenAPIDocument());
});

// OpenAPI YAML endpoint
router.get('/openapi.yaml', (req, res) => {
  const yaml = require('js-yaml');
  const openApiDoc = generateOpenAPIDocument();
  res.setHeader('Content-Type', 'application/x-yaml');
  res.send(yaml.dump(openApiDoc));
});

export { router as docsRoutes };