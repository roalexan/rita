const express = require('express');
const cors = require('cors');
const multer = require('multer');
const dotenv = require('dotenv');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Configure multer for image uploads (memory storage)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// Middleware
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || '*',
  credentials: true
}));
app.use(express.json());
app.use(express.static('public'));

// Load product data (mock Dynamics catalog)
const productsData = JSON.parse(fs.readFileSync(path.join(__dirname, 'products-data.json'), 'utf8'));

// ============================================================================
// TEXT SEARCH API
// ============================================================================

/**
 * Text search endpoint
 * Searches products by name, description, SKU, category, brand, or attributes
 * Query params: q (query string), category, brand, minPrice, maxPrice, availability
 */
app.get('/api/search/text', (req, res) => {
  try {
    const {
      q = '',
      category = '',
      brand = '',
      minPrice = 0,
      maxPrice = 999999,
      availability = ''
    } = req.query;

    let results = productsData;

    // Text search across multiple fields
    if (q) {
      const query = q.toLowerCase();
      results = results.filter(product => {
        return (
          product.name.toLowerCase().includes(query) ||
          product.description.toLowerCase().includes(query) ||
          product.sku.toLowerCase().includes(query) ||
          product.category.toLowerCase().includes(query) ||
          product.brand.toLowerCase().includes(query) ||
          product.tags.some(tag => tag.toLowerCase().includes(query)) ||
          Object.values(product.attributes).some(val =>
            val.toString().toLowerCase().includes(query)
          )
        );
      });
    }

    // Filter by category
    if (category) {
      results = results.filter(p =>
        p.category.toLowerCase() === category.toLowerCase()
      );
    }

    // Filter by brand
    if (brand) {
      results = results.filter(p =>
        p.brand.toLowerCase() === brand.toLowerCase()
      );
    }

    // Filter by price range
    const min = parseFloat(minPrice);
    const max = parseFloat(maxPrice);
    results = results.filter(p => p.price >= min && p.price <= max);

    // Filter by availability
    if (availability) {
      results = results.filter(p =>
        p.availability.toLowerCase() === availability.toLowerCase()
      );
    }

    // Sort by relevance (simple: exact matches first, then partial)
    if (q) {
      results.sort((a, b) => {
        const aExact = a.name.toLowerCase() === q.toLowerCase() ? 1 : 0;
        const bExact = b.name.toLowerCase() === q.toLowerCase() ? 1 : 0;
        return bExact - aExact;
      });
    }

    res.json({
      success: true,
      count: results.length,
      products: results
    });

  } catch (error) {
    console.error('Text search error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error during text search'
    });
  }
});

// ============================================================================
// IMAGE SEARCH API
// ============================================================================

/**
 * Image search endpoint
 * Accepts an uploaded image and finds similar products
 * Uses Azure Computer Vision for image analysis
 */
app.post('/api/search/image', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No image file uploaded'
      });
    }

    // Check if Azure Computer Vision is configured
    const azureKey = process.env.AZURE_COMPUTER_VISION_KEY;
    const azureEndpoint = process.env.AZURE_COMPUTER_VISION_ENDPOINT;

    if (!azureKey || !azureEndpoint || azureKey === 'your_computer_vision_key_here') {
      // Fallback to mock/simple similarity matching
      console.log('Azure Computer Vision not configured, using mock image search');
      const mockResults = mockImageSearch(req.file);
      return res.json(mockResults);
    }

    // Call Azure Computer Vision API
    const imageBuffer = req.file.buffer;
    const analysisResult = await analyzeImageWithAzure(imageBuffer, azureKey, azureEndpoint);

    // Match products based on detected tags and categories
    const matchedProducts = matchProductsByImageAnalysis(analysisResult);

    res.json({
      success: true,
      count: matchedProducts.length,
      products: matchedProducts,
      imageAnalysis: analysisResult // Include for debugging
    });

  } catch (error) {
    console.error('Image search error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error during image search',
      details: error.message
    });
  }
});

/**
 * Analyze image using Azure Computer Vision
 */
async function analyzeImageWithAzure(imageBuffer, apiKey, endpoint) {
  const url = `${endpoint}/vision/v3.2/analyze?visualFeatures=Categories,Tags,Color,Objects,Brands,Description`;

  const response = await axios.post(url, imageBuffer, {
    headers: {
      'Ocp-Apim-Subscription-Key': apiKey,
      'Content-Type': 'application/octet-stream'
    },
    timeout: 30000
  });

  return {
    tags: response.data.tags?.map(t => ({ name: t.name, confidence: t.confidence })) || [],
    categories: response.data.categories?.map(c => ({ name: c.name, score: c.score })) || [],
    colors: response.data.color?.dominantColors || [],
    description: response.data.description?.captions?.[0]?.text || ''
  };
}

/**
 * Match products based on image analysis results
 */
function matchProductsByImageAnalysis(analysis) {
  const results = productsData.map(product => {
    let score = 0;

    // Match tags (e.g., "sunglasses", "glasses", "eyewear")
    analysis.tags.forEach(tag => {
      if (product.tags.includes(tag.name.toLowerCase())) {
        score += tag.confidence * 10;
      }
      if (product.name.toLowerCase().includes(tag.name.toLowerCase())) {
        score += tag.confidence * 5;
      }
      if (product.description.toLowerCase().includes(tag.name.toLowerCase())) {
        score += tag.confidence * 3;
      }
    });

    // Match colors
    analysis.colors.forEach(color => {
      const productColor = product.attributes.color?.toLowerCase() || '';
      if (productColor.includes(color.toLowerCase())) {
        score += 5;
      }
    });

    // Match category from description
    if (analysis.description) {
      const desc = analysis.description.toLowerCase();
      if (desc.includes(product.category.toLowerCase())) {
        score += 10;
      }
    }

    return { ...product, matchScore: score };
  });

  // Sort by match score and return top results
  return results
    .filter(p => p.matchScore > 0)
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, 20); // Top 20 results
}

/**
 * Mock image search (when Azure is not configured)
 * Returns random subset of products for testing
 */
function mockImageSearch(file) {
  console.log(`Mock image search: received ${file.originalname} (${file.size} bytes)`);

  // Return randomized subset of products
  const shuffled = [...productsData].sort(() => Math.random() - 0.5);
  const results = shuffled.slice(0, 5);

  return {
    success: true,
    count: results.length,
    products: results,
    mock: true,
    message: 'Using mock image search (Azure Computer Vision not configured)'
  };
}

// ============================================================================
// PRODUCT DETAILS API
// ============================================================================

/**
 * Get single product by ID
 */
app.get('/api/products/:id', (req, res) => {
  const product = productsData.find(p => p.id === req.params.id);

  if (!product) {
    return res.status(404).json({
      success: false,
      error: 'Product not found'
    });
  }

  res.json({
    success: true,
    product
  });
});

/**
 * Get all products (for testing)
 */
app.get('/api/products', (req, res) => {
  res.json({
    success: true,
    count: productsData.length,
    products: productsData
  });
});

// ============================================================================
// FILTER OPTIONS API
// ============================================================================

/**
 * Get available filter options (categories, brands, price range)
 */
app.get('/api/filters', (req, res) => {
  const categories = [...new Set(productsData.map(p => p.category))];
  const brands = [...new Set(productsData.map(p => p.brand))];
  const prices = productsData.map(p => p.price);

  res.json({
    success: true,
    filters: {
      categories: categories.sort(),
      brands: brands.sort(),
      priceRange: {
        min: Math.min(...prices),
        max: Math.max(...prices)
      }
    }
  });
});

// ============================================================================
// HEALTH CHECK
// ============================================================================

app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    azureConfigured: !!(
      process.env.AZURE_COMPUTER_VISION_KEY &&
      process.env.AZURE_COMPUTER_VISION_ENDPOINT &&
      process.env.AZURE_COMPUTER_VISION_KEY !== 'your_computer_vision_key_here'
    )
  });
});

// ============================================================================
// START SERVER
// ============================================================================

app.listen(PORT, () => {
  console.log(`\n🚀 Rita Retail Assistant API`);
  console.log(`   Server running on http://localhost:${PORT}`);
  console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`   Product catalog: ${productsData.length} items loaded`);

  const azureConfigured = !!(
    process.env.AZURE_COMPUTER_VISION_KEY &&
    process.env.AZURE_COMPUTER_VISION_ENDPOINT &&
    process.env.AZURE_COMPUTER_VISION_KEY !== 'your_computer_vision_key_here'
  );

  if (azureConfigured) {
    console.log(`   Azure Computer Vision: ✓ Configured`);
  } else {
    console.log(`   Azure Computer Vision: ✗ Not configured (using mock image search)`);
    console.log(`   To enable: Set AZURE_COMPUTER_VISION_KEY and AZURE_COMPUTER_VISION_ENDPOINT in .env`);
  }

  console.log(`\n📚 API Endpoints:`);
  console.log(`   GET  /api/search/text?q=...&category=...&brand=...&minPrice=...&maxPrice=...&availability=...`);
  console.log(`   POST /api/search/image (multipart/form-data with 'image' field)`);
  console.log(`   GET  /api/products/:id`);
  console.log(`   GET  /api/products`);
  console.log(`   GET  /api/filters`);
  console.log(`   GET  /api/health`);
  console.log();
});

// Error handling
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});
