#!/bin/bash

# Rita API Test Script
# Tests all API endpoints to verify functionality

API_URL="http://localhost:3000"

echo "🧪 Testing Rita API Endpoints"
echo "=============================="
echo ""

# Test 1: Health Check
echo "1️⃣  Testing health check..."
curl -s "$API_URL/api/health" | json_pp 2>/dev/null || echo "✗ Failed"
echo ""

# Test 2: Get all products
echo "2️⃣  Testing get all products..."
PRODUCTS=$(curl -s "$API_URL/api/products")
PRODUCT_COUNT=$(echo $PRODUCTS | grep -o '"count":[0-9]*' | grep -o '[0-9]*')
echo "   Found $PRODUCT_COUNT products"
echo ""

# Test 3: Get filter options
echo "3️⃣  Testing get filters..."
curl -s "$API_URL/api/filters" | json_pp 2>/dev/null || echo "✗ Failed"
echo ""

# Test 4: Text search (no query - returns all)
echo "4️⃣  Testing text search (all products)..."
RESULTS=$(curl -s "$API_URL/api/search/text")
RESULT_COUNT=$(echo $RESULTS | grep -o '"count":[0-9]*' | grep -o '[0-9]*')
echo "   Returned $RESULT_COUNT results"
echo ""

# Test 5: Text search with query
echo "5️⃣  Testing text search (query: 'sunglasses')..."
RESULTS=$(curl -s "$API_URL/api/search/text?q=sunglasses")
RESULT_COUNT=$(echo $RESULTS | grep -o '"count":[0-9]*' | grep -o '[0-9]*')
echo "   Returned $RESULT_COUNT results"
echo ""

# Test 6: Text search with filters
echo "6️⃣  Testing text search with filters (category: Eyewear, price < 100)..."
RESULTS=$(curl -s "$API_URL/api/search/text?category=Eyewear&maxPrice=100")
RESULT_COUNT=$(echo $RESULTS | grep -o '"count":[0-9]*' | grep -o '[0-9]*')
echo "   Returned $RESULT_COUNT results"
echo ""

# Test 7: Get single product
echo "7️⃣  Testing get single product (PROD-001)..."
curl -s "$API_URL/api/products/PROD-001" | json_pp 2>/dev/null || echo "✗ Failed"
echo ""

# Test 8: Image search (will use mock since Azure not configured)
echo "8️⃣  Testing image search (mock mode)..."
echo "   Note: Skipping image search test (requires multipart form data)"
echo "   To test manually: curl -X POST -F 'image=@yourimage.jpg' $API_URL/api/search/image"
echo ""

echo "✅ API tests complete!"
echo ""
echo "To run the server: npm start"
echo "To test the web UI: open http://localhost:3000 in your browser"
