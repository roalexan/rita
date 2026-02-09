# Rita - Retail Intelligence & Try-On Assistant for Dynamics 365

**Version:** 1.0 MVP
**Status:** Phase 1 Implementation

**Rita** (Retail Intelligence & Try-On Assistant) is an AI-powered assistant that helps sales associates quickly search and discover products to assist customers. Features include text search, image-based similarity search, and future virtual try-on capabilities.

---

## Features (Phase 1 MVP)

✅ **Text Search**
- Natural language search across product catalog
- Search by name, SKU, category, brand, attributes
- Advanced filters: price range, availability, category, brand
- Real-time search suggestions

✅ **Image Search**
- Upload or take a photo to find similar products
- AI-powered visual similarity matching (Azure Computer Vision)
- Fallback to mock search for testing without Azure

✅ **Backend APIs**
- RESTful API with Express.js
- Ready for Dynamics 365 integration
- CORS-enabled for Canvas App connectivity

✅ **Web UI for Testing**
- Responsive web interface
- Test both text and image search
- View product details and results

✅ **Canvas App Guide**
- Step-by-step Power Apps implementation
- Power Fx formulas provided
- Dynamics 365 integration instructions

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Retail Sales Associate                   │
└───────────────┬─────────────────────────────────────────────┘
                │
      ┌─────────┴─────────┐
      │                   │
┌─────▼──────┐    ┌──────▼──────┐
│ Canvas App │    │   Web UI    │
│ (Power Apps)│    │  (Testing)  │
└─────┬──────┘    └──────┬──────┘
      │                   │
      └─────────┬─────────┘
                │
        ┌───────▼────────┐
        │  Backend API   │
        │  (Express.js)  │
        └───────┬────────┘
                │
        ┌───────┴────────┐
        │                │
┌───────▼────────┐  ┌───▼────────────────┐
│ Azure Computer │  │   Dynamics 365     │
│    Vision      │  │  Product Catalog   │
└────────────────┘  └────────────────────┘
```

---

## Quick Start

### Prerequisites

- **Node.js** 18+ and npm
- **Azure Account** (optional, for Computer Vision)
- **Dynamics 365** environment (for production integration)
- **Power Apps** license (for Canvas App deployment)

### Installation

1. **Clone and install dependencies:**

```bash
cd /mnt/c/microsoft/repos/iris
npm install
```

2. **Configure environment:**

```bash
cp .env.example .env
# Edit .env with your Azure credentials (optional for MVP)
```

3. **Start the server:**

```bash
npm start
# Or for development with auto-reload:
npm run dev
```

4. **Open web UI:**

Navigate to `http://localhost:3000` in your browser.

---

## API Endpoints

### Text Search
```http
GET /api/search/text?q=sunglasses&category=Eyewear&brand=StyleVision&minPrice=50&maxPrice=200&availability=In Stock
```

**Response:**
```json
{
  "success": true,
  "count": 3,
  "products": [...]
}
```

### Image Search
```http
POST /api/search/image
Content-Type: multipart/form-data

image: <file>
```

**Response:**
```json
{
  "success": true,
  "count": 5,
  "products": [...],
  "mock": false
}
```

### Get Product
```http
GET /api/products/PROD-001
```

### Get All Products
```http
GET /api/products
```

### Get Filter Options
```http
GET /api/filters
```

**Response:**
```json
{
  "success": true,
  "filters": {
    "categories": ["Eyewear"],
    "brands": ["StyleVision", "VisionPro", ...],
    "priceRange": { "min": 49.99, "max": 199.99 }
  }
}
```

### Health Check
```http
GET /api/health
```

---

## Configuration

### Environment Variables

Edit `.env` file:

```bash
# Server
PORT=3000
NODE_ENV=development

# Azure Computer Vision (optional for MVP)
AZURE_COMPUTER_VISION_KEY=your_key_here
AZURE_COMPUTER_VISION_ENDPOINT=https://your-resource.cognitiveservices.azure.com/

# Dynamics 365 (for production)
DYNAMICS_INSTANCE_URL=https://your-org.crm.dynamics.com
DYNAMICS_CLIENT_ID=your_client_id
DYNAMICS_CLIENT_SECRET=your_client_secret
DYNAMICS_TENANT_ID=your_tenant_id

# CORS
ALLOWED_ORIGINS=http://localhost:3000,https://apps.powerapps.com
```

### Without Azure Computer Vision

The app works perfectly without Azure credentials. Image search will use a mock similarity algorithm for testing purposes.

---

## Testing the APIs

### Using cURL

**Text Search:**
```bash
curl "http://localhost:3000/api/search/text?q=aviator"
```

**Image Search:**
```bash
curl -X POST http://localhost:3000/api/search/image \
  -F "image=@/path/to/sunglasses.jpg"
```

### Using Postman

1. Import the following as a collection
2. Test each endpoint
3. View formatted JSON responses

---

## Canvas App Deployment

See **[CANVAS_APP_GUIDE.md](./CANVAS_APP_GUIDE.md)** for detailed instructions on:
- Creating custom connector for backend API
- Building Canvas App UI with Power Fx formulas
- Integrating with Dynamics 365 product catalog
- Deploying to sales team tablets

---

## Project Structure

```
iris/
├── server.js                 # Express API server
├── package.json              # Dependencies and scripts
├── products-data.json        # Sample product catalog (10 items)
├── .env.example              # Environment variable template
├── .gitignore               # Git ignore rules
├── SPEC.md                  # Full product specification
├── CANVAS_APP_GUIDE.md      # Power Apps implementation guide
├── README.md                # This file
└── public/
    ├── index.html           # Web UI homepage
    ├── app.js               # Frontend JavaScript
    └── (styles inline)
```

---

## Development Workflow

### Adding New Products

Edit `products-data.json`:

```json
{
  "id": "PROD-011",
  "name": "New Product",
  "sku": "SKU-011",
  "description": "Product description",
  "category": "Eyewear",
  "brand": "BrandName",
  "price": 99.99,
  "currency": "USD",
  "availability": "In Stock",
  "inventory_count": 50,
  "attributes": {
    "color": "Black",
    "material": "Acetate",
    "size": "Medium",
    "lens_type": "Polarized"
  },
  "image_url": "https://example.com/image.jpg",
  "tags": ["tag1", "tag2"]
}
```

### Testing Image Search

1. Place test images in a `test-images/` folder
2. Use web UI to upload images
3. Check console logs for Azure API responses
4. Verify match scores are reasonable

---

## Deployment

### Option 1: Azure App Service

```bash
# Login to Azure
az login

# Create resource group
az group create --name iris-rg --location eastus

# Create App Service plan
az appservice plan create --name iris-plan --resource-group iris-rg --sku B1 --is-linux

# Create web app
az webapp create --name iris-api --resource-group iris-rg --plan iris-plan --runtime "NODE:18-lts"

# Deploy code
zip -r deploy.zip . -x "node_modules/*" -x ".git/*"
az webapp deployment source config-zip --resource-group iris-rg --name iris-api --src deploy.zip

# Set environment variables
az webapp config appsettings set --resource-group iris-rg --name iris-api --settings \
  AZURE_COMPUTER_VISION_KEY="your-key" \
  AZURE_COMPUTER_VISION_ENDPOINT="your-endpoint"
```

### Option 2: Docker

```dockerfile
# Dockerfile (create this)
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["node", "server.js"]
```

```bash
# Build and run
docker build -t iris-api .
docker run -p 3000:3000 --env-file .env iris-api
```

### Option 3: Local/On-Premises

- Run `npm start` on server
- Use PM2 or systemd for process management
- Configure reverse proxy (nginx) for HTTPS
- Ensure firewall allows Power Apps to connect

---

## Troubleshooting

### Server won't start

**Issue:** `Error: Cannot find module 'express'`
**Solution:** Run `npm install`

**Issue:** `Error: listen EADDRINUSE :::3000`
**Solution:** Port 3000 is in use. Change `PORT` in `.env` or kill existing process:
```bash
# Linux/Mac
lsof -ti:3000 | xargs kill

# Windows
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```

### Image search returns mock results

**Issue:** Not using Azure Computer Vision
**Solution:** This is expected behavior when Azure is not configured. To enable:
1. Create Computer Vision resource in Azure Portal
2. Copy key and endpoint to `.env`
3. Restart server

### CORS errors in Canvas App

**Issue:** `Access-Control-Allow-Origin` error
**Solution:** Add Power Apps domain to `ALLOWED_ORIGINS` in `.env`:
```
ALLOWED_ORIGINS=http://localhost:3000,https://apps.powerapps.com,https://apps.preview.powerapps.com
```

### Products not showing in Canvas App

**Issue:** Custom connector failing
**Solution:**
1. Test API directly: `curl http://your-domain/api/health`
2. Verify custom connector URL matches deployed API
3. Check Power Apps Monitor for error details

---

## Phase 2 Roadmap (Future)

🔮 **Virtual Try-On**
- Camera integration for AR overlay
- Azure Face API for facial feature detection
- Save try-on sessions to customer record

🔮 **Enhanced AI**
- Train custom vision model on product catalog
- Semantic search with Azure Cognitive Search
- Personalized recommendations based on history

🔮 **Offline Mode**
- Cache products locally in Canvas App
- Sync when connectivity restored
- Background data refresh

---

## Performance Tips

1. **Limit search results:** Currently returns all matches. Add pagination:
   ```javascript
   .slice(0, 50) // Top 50 results only
   ```

2. **Compress images:** Large product images slow down gallery rendering. Resize to max 500px width.

3. **Cache filter options:** Load once on app start, not on every search.

4. **Use CDN:** Host product images on Azure Blob Storage + CDN.

---

## Security Considerations

### Production Checklist

- [ ] Enable HTTPS (required for Power Apps)
- [ ] Add API key authentication to custom connector
- [ ] Store secrets in Azure Key Vault, not .env
- [ ] Restrict CORS to specific Power Apps domains
- [ ] Implement rate limiting (already included in server.js template)
- [ ] Sanitize user inputs to prevent injection attacks
- [ ] Enable Azure DDoS protection
- [ ] Review Dynamics 365 security roles

---

## Support & Contributing

### Getting Help

1. Check [SPEC.md](./SPEC.md) for product requirements
2. Review [CANVAS_APP_GUIDE.md](./CANVAS_APP_GUIDE.md) for Canvas App setup
3. Test APIs with `curl` or Postman before debugging Canvas App
4. Check server logs: `npm run dev` shows detailed errors

### Reporting Issues

Please include:
- Node.js version: `node --version`
- Error messages from server logs
- Steps to reproduce
- Browser console errors (for web UI issues)

---

## License

Copyright © 2026 Microsoft. All rights reserved.

---

## Acknowledgments

- **Azure Computer Vision** for image analysis
- **Dynamics 365** for product catalog integration
- **Power Apps** for low-code UI development

---

**Built with ❤️ for retail sales teams**
