# Rita - Retail Intelligence & Try-On Assistant for Dynamics 365

**Version**: 2.0
**Date**: February 10, 2026
**Status**: Draft

---

## 1. Overview

**Purpose**: Enable retail sales associates to quickly search and discover products from the catalog to assist customers in making purchasing decisions, using text, images, and virtual try-on capabilities.

**Platform**: Power Apps frontend integrated with Dynamics 365 Finance & Operations (F&O) via X++ extensions, leveraging Dataverse tables and LLM-based AI capabilities.

**Primary Users**: Retail sales associates, store employees

**Key Architectural Principles**:
- LLM-first approach for search and intelligence
- Leverage existing F&O product and inventory tables
- Power Apps for rapid UI development
- X++ for business logic and data access
- OpenAI/LLM services instead of Azure Cognitive Services

---

## 2. Core Features

### Feature 1: Text Search
- Natural language search across product catalog
- Search by: product name, SKU, category, brand, attributes (color, size, material)
- **LLM-powered query understanding**: Converts natural language to Dataverse queries
- Auto-suggestions as user types
- Filters: price range, availability, category, brand
- Results show: product image, name, price, availability, variants
- Semantic search using LLM embeddings for better relevance

### Feature 2: Image Search
- Customer shows item they like → sales associate takes photo or uploads image
- **LLM vision model extracts features** from image (color, style, material, product type)
- Extracted features converted to natural language query
- Leverages text search infrastructure with semantic re-ranking
- Results ranked by similarity to extracted features
- Option to refine by filters after image search

### Feature 3: Virtual Try-On
- Camera-based AR try-on for applicable products (glasses, jewelry, watches, hats)
- Upload customer photo for virtual try-on
- Share try-on results with customer (email/SMS)
- Save try-on sessions to customer record in Dynamics
- *Note: This feature may use external AR SDK as LLM-based AR is not yet mature*

---

## 3. Key User Flows

### Flow A: Customer asks "Do you have something like this?"
1. Sales associate opens Rita Power App
2. Takes photo of customer's reference item
3. **Image sent to GPT-4V** → extracts features (e.g., "red athletic shoe with white stripes")
4. **Features converted to query** via LLM + RAG
5. **X++ extension queries** F&O tables (EcoResProduct, InventTable, InventDim)
6. App shows similar products from catalog
7. Associate applies additional filters (size, price)
8. Shows results to customer on device
9. Adds selected item to quote/order in Dynamics

### Flow B: Customer browsing - "I'm looking for blue sneakers"
1. Associate types or speaks "blue sneakers" in search
2. **LLM with RAG** understands query needs:
   - Product category: Footwear/Sneakers
   - Color dimension: Blue variants
   - Inventory: In-stock items
3. **Function calling** generates structured query parameters
4. **X++ extension** builds and executes OData query against Dataverse
5. Results show available inventory with images
6. Associate uses filters (brand, size)
7. Selects product → shows details
8. Customer wants to try virtually (if applicable)
9. Uses camera for virtual try-on
10. Adds to cart/creates opportunity in Dynamics

### Flow C: Follow-up after store visit
1. Associate accesses customer's Dynamics record
2. Views saved searches and try-on sessions (stored in custom tables)
3. **LLM generates personalized recommendations** based on history
4. Sends follow-up with product recommendations
5. Links to previous session for context

---

## 4. Technical Architecture

### 4.1 Frontend: Power Apps

**Type**: Canvas App or Model-Driven App

**Key Screens**:
1. **Home/Search**: Search bar + camera button + voice input
2. **Search Results**: Grid view with product images, filters
3. **Product Detail**: Image, specs, availability, "Try On" button
4. **Camera**: Image capture for image search and try-on
5. **Customer History**: Timeline of interactions

**Data Connections**:
- Custom connectors to X++ services (via OData or Custom API)
- Dataverse connector for direct table access (read-only)
- OpenAI connector for LLM interactions

### 4.2 Backend: Dynamics 365 F&O with X++ Extensions

**X++ Services**:

1. **ProductSearchService**
   - `searchByNaturalLanguage(query: string): ProductSearchResult[]`
   - `searchByImage(imageBase64: string): ProductSearchResult[]`
   - `getProductDetails(productId: string): ProductDetail`
   - `getInventoryAvailability(productId: string, dimensions: InventDim): InventAvailability`

2. **LLMIntegrationService**
   - `extractImageFeatures(imageBase64: string): ImageFeatures`
   - `naturalLanguageToQuery(query: string, schema: string): QueryParameters`
   - `generateProductDescription(product: EcoResProduct): string`

3. **CustomerInteractionService**
   - `saveSearchSession(customerId: string, searchData: SearchSession): void`
   - `saveTryOnSession(customerId: string, tryOnData: TryOnSession): void`
   - `getCustomerHistory(customerId: string): InteractionHistory`

**OData Endpoints**:
- Expose F&O tables via standard OData v4
- Custom endpoints for search results
- Batch operations for efficiency

### 4.3 AI/LLM Services

**OpenAI API Integration**:

1. **GPT-4 Turbo with Vision**
   - Image feature extraction
   - Returns structured JSON with product attributes

2. **GPT-4 Turbo for Query Generation**
   - Natural language understanding
   - Function calling for structured output
   - RAG for F&O schema context

3. **Text Embeddings (text-embedding-3-large)**
   - Product description embeddings (pre-computed)
   - Query embeddings (computed at search time)
   - Semantic similarity matching

**LLM Integration Pattern**:
```
Power App → X++ Service → OpenAI API → X++ Processing → Dataverse Query → Results
```

### 4.4 Data Storage: Dataverse Tables

**Standard F&O Tables** (read):
- `EcoResProduct` - Product master data
- `EcoResProductTranslation` - Localized names/descriptions
- `InventTable` - Item details, pricing
- `InventTableModule` - Module-specific item data
- `InventDim` - Inventory dimensions (size, color, configuration)
- `InventSum` - On-hand inventory
- `EcoResCategory` - Product categories/hierarchy
- `EcoResAttribute` - Product attributes
- `EcoResProductImage` - Product images

**Custom Tables** (new):
- `RitaSearchSession` - Search history
- `RitaTryOnSession` - Try-on history
- `RitaProductEnrichment` - AI-generated descriptions and embeddings
- `RitaLLMCache` - Cached LLM responses for performance

---

## 5. Data Model

### 5.1 Standard F&O Tables (Extended)

#### EcoResProduct
**Purpose**: Core product master
**Key Fields**:
- `RecId`: Unique identifier
- `DisplayProductNumber`: SKU/Product number
- `SearchName`: Searchable product name

**Extension**: `RitaEcoResProductExtension`
- `AIDescription`: AI-generated semantic description
- `DescriptionEmbedding`: Vector embedding (stored as JSON)
- `LastAIUpdateDate`: Timestamp of last AI enrichment

#### InventTable
**Purpose**: Item-specific details
**Key Fields**:
- `ItemId`: Item identifier
- `NameAlias`: Item name
- `Price`: Base price
- `ProductType`: Product type enumeration

**Relationships**:
- Links to `EcoResProduct` via `Product` field

#### InventDim
**Purpose**: Inventory dimensions (variants)
**Key Fields**:
- `InventDimId`: Dimension identifier
- `InventSizeId`: Size
- `InventColorId`: Color
- `InventStyleId`: Style
- `ConfigId`: Configuration

**Usage**: Critical for variant search (e.g., "red shirt in large")

#### InventSum
**Purpose**: Inventory on-hand quantities
**Key Fields**:
- `ItemId`: Item reference
- `InventDimId`: Dimension reference
- `AvailPhysical`: Available quantity
- `InventLocationId`: Warehouse/location

### 5.2 Custom Tables

#### RitaSearchSession
**Purpose**: Track customer search interactions
**Fields**:
- `SessionId`: Unique identifier (GUID)
- `CustomerId`: Dynamics customer reference
- `AssociateId`: Employee/user reference
- `SearchType`: Enum (Text, Image, Voice)
- `SearchQuery`: Original query text
- `ImageData`: Base64 image (if image search)
- `ExtractedFeatures`: JSON (from LLM)
- `QueryParameters`: JSON (generated query params)
- `ResultCount`: Number of results
- `SelectedProducts`: JSON array of selected product IDs
- `CreatedDateTime`: Timestamp

#### RitaTryOnSession
**Purpose**: Track virtual try-on sessions
**Fields**:
- `SessionId`: Unique identifier (GUID)
- `CustomerId`: Customer reference
- `ProductId`: Product tried on
- `TryOnImage`: Base64 or blob reference
- `CustomerFeedback`: Text feedback
- `Shared`: Boolean (was it shared?)
- `SharedVia`: Enum (Email, SMS, None)
- `CreatedDateTime`: Timestamp

#### RitaProductEnrichment
**Purpose**: AI-generated product metadata
**Fields**:
- `ProductRecId`: Link to EcoResProduct
- `SemanticDescription`: LLM-generated description
- `DescriptionEmbedding`: JSON array of embedding vector
- `VisualFeatures`: JSON (color, style, material)
- `SearchKeywords`: Generated keywords for search
- `EnrichmentDate`: When generated
- `LLMModel`: Which model version used

#### RitaLLMCache
**Purpose**: Cache LLM responses for performance and cost
**Fields**:
- `CacheKey`: Hash of input (query + context)
- `RequestType`: Enum (ImageFeatureExtraction, QueryGeneration, etc.)
- `InputHash`: SHA256 of input
- `Response`: JSON response from LLM
- `CreatedDateTime`: Cache timestamp
- `ExpirationDateTime`: When to invalidate
- `HitCount`: Number of cache hits

---

## 6. LLM Integration Details

### 6.1 Natural Language to Query (RAG + Function Calling)

**Architecture**: Hybrid approach combining RAG and structured output

**Step 1: RAG Context Retrieval**

When user enters query "red sneakers under $100 in size 10":

1. **Schema Documentation** (stored in vector DB or cached):
   ```
   - EcoResProduct: Contains product master data
   - InventTable: Contains pricing (Price field)
   - InventDim: Contains color (InventColorId), size (InventSizeId)
   - Color codes: RED01=Red, RED02=Crimson, BLU01=Blue, etc.
   - Size codes: SZ10=Size 10, SZ11=Size 11, etc.
   ```

2. **Example Queries** (few-shot learning):
   ```
   Query: "blue shirts in medium"
   → category=Shirts, color=BLU01, size=SZM

   Query: "running shoes under $75"
   → category=Athletic Footwear, priceMax=75
   ```

3. **Retrieve relevant context** based on query terms

**Step 2: LLM Function Calling**

```json
{
  "name": "buildProductQuery",
  "description": "Build a structured query for F&O product search",
  "parameters": {
    "type": "object",
    "properties": {
      "productType": {
        "type": "string",
        "description": "Product category (e.g., Footwear, Apparel)"
      },
      "subCategory": {
        "type": "string",
        "description": "Sub-category (e.g., Sneakers, Athletic Shoes)"
      },
      "attributes": {
        "type": "object",
        "properties": {
          "colorCodes": {"type": "array", "items": {"type": "string"}},
          "sizeCodes": {"type": "array", "items": {"type": "string"}},
          "material": {"type": "string"},
          "style": {"type": "string"}
        }
      },
      "priceRange": {
        "type": "object",
        "properties": {
          "min": {"type": "number"},
          "max": {"type": "number"}
        }
      },
      "filters": {
        "type": "object",
        "properties": {
          "inStockOnly": {"type": "boolean"},
          "brands": {"type": "array"}
        }
      }
    }
  }
}
```

**Step 3: X++ Query Construction**

X++ receives structured parameters and builds OData query:

```xpp
// Pseudo X++ code
public ProductSearchResult[] executeProductSearch(QueryParameters params)
{
    Query query = new Query();
    QueryBuildDataSource qbdsProduct = query.addDataSource(tableNum(EcoResProduct));
    QueryBuildDataSource qbdsInvent = qbdsProduct.addDataSource(tableNum(InventTable));
    QueryBuildDataSource qbdsDim = qbdsInvent.addDataSource(tableNum(InventDim));

    // Add filters based on params
    if (params.priceRange.max)
    {
        qbdsInvent.addRange(fieldNum(InventTable, Price))
            .value(queryValue(0) + '..' + queryValue(params.priceRange.max));
    }

    if (params.attributes.colorCodes)
    {
        qbdsDim.addRange(fieldNum(InventDim, InventColorId))
            .value(this.buildInClause(params.attributes.colorCodes));
    }

    // Execute and return results
    return this.executeQuery(query);
}
```

**Benefits**:
- RAG provides schema understanding and business context
- Function calling ensures valid, structured output
- X++ validates and safely constructs queries
- Easy to debug and log each step

### 6.2 Image Search (Feature Extraction → Query)

**Step 1: Image Feature Extraction**

```http
POST https://api.openai.com/v1/chat/completions
{
  "model": "gpt-4-turbo-2024-04-09",
  "messages": [
    {
      "role": "system",
      "content": "Extract structured product features from images."
    },
    {
      "role": "user",
      "content": [
        {
          "type": "text",
          "text": "Analyze this product image and extract: product type, colors, materials, style, patterns, formality level. Return as JSON."
        },
        {
          "type": "image_url",
          "image_url": {"url": "data:image/jpeg;base64,..."}
        }
      ]
    }
  ],
  "response_format": {"type": "json_object"}
}
```

**Response**:
```json
{
  "productType": "athletic shoe",
  "primaryColor": "red",
  "accentColors": ["white", "black"],
  "material": "canvas/mesh",
  "style": "low-top sneaker",
  "pattern": "striped accents on side",
  "formality": "casual athletic",
  "gender": "unisex",
  "features": ["lace-up", "rubber sole", "padded collar"]
}
```

**Step 2: Feature to Natural Language**

Convert extracted features to search query:
```
"Find athletic shoes that are red with white accents, casual style,
canvas or mesh material"
```

**Step 3: Use Text Search Pipeline**

- Feed into same RAG + Function Calling system
- Generate query parameters
- Execute search

**Step 4: Semantic Re-ranking (Optional)**

After getting initial results:

1. Generate embedding of extracted features
2. Compare with pre-computed product embeddings (from `RitaProductEnrichment`)
3. Re-rank results by cosine similarity
4. Boost results with matching visual features

**X++ Implementation**:
```xpp
public class RitaImageSearchService
{
    public ProductSearchResult[] searchByImage(str imageBase64)
    {
        // Step 1: Extract features via LLM
        ImageFeatures features = RitaLLMIntegration::extractImageFeatures(imageBase64);

        // Step 2: Convert to natural language query
        str naturalQuery = this.featuresToNaturalLanguage(features);

        // Step 3: Use text search
        ProductSearchResult[] results = RitaProductSearchService::searchByNaturalLanguage(naturalQuery);

        // Step 4: Semantic re-ranking (optional)
        if (enableSemanticReranking)
        {
            results = this.rerankBySemanticSimilarity(features, results);
        }

        return results;
    }
}
```

### 6.3 Product Data Enrichment

**Batch Job: Generate AI Descriptions**

Run periodically (nightly) or on-demand for new products:

```xpp
public class RitaProductEnrichmentBatch extends RunBaseBatch
{
    public void run()
    {
        EcoResProduct product;
        InventTable inventTable;

        while select product
            where product.AIDescription == ''
            join inventTable
                where inventTable.Product == product.RecId
        {
            // Generate description via LLM
            str aiDescription = RitaLLMIntegration::generateProductDescription(
                product.SearchName,
                inventTable.NameAlias,
                this.getProductAttributes(product.RecId)
            );

            // Generate embedding
            real[] embedding = RitaLLMIntegration::generateEmbedding(aiDescription);

            // Save to enrichment table
            RitaProductEnrichment enrichment;
            enrichment.ProductRecId = product.RecId;
            enrichment.SemanticDescription = aiDescription;
            enrichment.DescriptionEmbedding = Global::json(embedding);
            enrichment.EnrichmentDate = DateTimeUtil::utcNow();
            enrichment.insert();
        }
    }
}
```

**LLM Prompt for Product Description**:
```
Generate a detailed, searchable description for this product:
- Product Name: {name}
- Category: {category}
- Attributes: {color, size, material, style}
- Current Description: {existing}

Create a 2-3 sentence description optimized for semantic search.
Focus on: visual characteristics, use cases, style, target audience.
```

---

## 7. Integration Points

### 7.1 Dynamics 365 F&O

**Read Access**:
- Product Catalog (EcoResProduct, InventTable)
- Inventory (InventDim, InventSum, InventLocation)
- Customer Records (CustTable)
- Pricing (PriceDiscTable)

**Write Access**:
- Sales Quotations (SalesQuotationTable, SalesQuotationLine)
- Sales Orders (SalesTable, SalesLine)
- Activities/Notes (Custom activity logging)
- Search History (RitaSearchSession)
- Try-On History (RitaTryOnSession)

**Integration Methods**:
- OData endpoints for standard tables
- Custom X++ services for complex operations
- Batch jobs for data enrichment
- Real-time events for inventory updates

### 7.2 OpenAI API

**Endpoints Used**:
- `/v1/chat/completions` - GPT-4 Turbo, GPT-4V
- `/v1/embeddings` - text-embedding-3-large

**Authentication**:
- API Key stored in Azure Key Vault
- Retrieved by X++ service at runtime
- Rotated regularly per security policy

**Rate Limiting**:
- Implement retry logic with exponential backoff
- Cache frequently used responses
- Batch embedding generation

**Cost Management**:
- Cache LLM responses (RitaLLMCache table)
- Use cheaper models where appropriate (e.g., GPT-3.5 for simple queries)
- Monitor usage via Azure Cost Management

### 7.3 Power Apps

**Custom Connectors**:
- `RitaProductSearch` - Search operations
- `RitaImageAnalysis` - Image upload and analysis
- `RitaCustomerHistory` - Historical interactions

**Dataverse Direct Access**:
- Read-only views of F&O tables via virtual tables
- Read/write access to custom Rita tables

**Authentication**:
- Azure AD authentication
- Power Apps uses service principal for X++ calls
- Row-level security based on user roles

### 7.4 External Systems (Future)

**Potential Integrations**:
- **POS System**: Real-time inventory sync
- **E-commerce Platform**: Product catalog sync, unified customer view
- **Email/SMS Gateway**: Share try-on results, follow-up messages
- **AR Try-On SDK**: Third-party AR capabilities
- **Analytics Platform**: Search analytics, conversion tracking

---

## 8. Security & Compliance

### 8.1 Authentication & Authorization

**Power Apps**:
- Azure AD authentication required
- Multi-factor authentication enforced
- Session timeout: 30 minutes of inactivity

**X++ Services**:
- Service-to-service authentication via Azure AD app registration
- API key for OpenAI stored in Key Vault, not in code
- Role-based access control (RBAC)

**Security Roles** (F&O):
- `RitaSalesAssociate`: Basic search and try-on
- `RitaStoreManager`: Access to all customer history, analytics
- `RitaAdmin`: System configuration, data enrichment management

### 8.2 Data Privacy

**Customer Images**:
- Explicit consent required before capture
- Try-on images: 30-day retention policy
- Auto-delete after expiration
- Customer can request immediate deletion (GDPR right to erasure)

**Search History**:
- Anonymized after 90 days (remove customer link, keep aggregate data)
- Used for analytics and model improvement
- Customer can opt-out of history tracking

**LLM Data Processing**:
- Images sent to OpenAI: Zero data retention agreement
- Do not use customer data for model training (opt-out of OpenAI training)
- PII stripped from queries before sending to LLM

### 8.3 Compliance

**GDPR (Europe)**:
- Data processing agreements with OpenAI
- Customer consent management
- Right to access, delete, port data
- Audit trail of all data access

**CCPA (California)**:
- Disclosure of data collection practices
- Opt-out mechanism for data sales (not applicable)
- Consumer rights: access, deletion

**Industry-Specific**:
- PCI DSS: No credit card data stored in Rita
- SOC 2: Audit trail, access controls
- ISO 27001: Information security management

### 8.4 Audit Trail

**Logged Activities** (via `RitaSearchSession`, `RitaTryOnSession`):
- All search queries (text and image)
- Products viewed and selected
- Try-on sessions
- Data access by associates
- System configuration changes

**Audit Data Retention**: 7 years (regulatory requirement)

**Audit Reports**:
- Monthly compliance reports
- Anomaly detection (unusual search patterns)
- Associate activity monitoring

---

## 9. UI/UX Considerations

### 9.1 Device Support

**Primary**: Tablet (iPad, Surface Pro)
- 10-13" screen optimized layouts
- Touch-first interface
- Landscape and portrait orientations

**Secondary**: Mobile Phone (iOS, Android)
- 5-7" screen responsive layouts
- Simplified feature set
- Portrait primary

**Tertiary**: Desktop/Laptop
- Web browser (Edge, Chrome)
- Back-office functions (analytics, configuration)
- Mouse and keyboard optimized

### 9.2 Key Screens

**1. Home/Search**
- Large search bar (voice input enabled)
- Camera button (prominent, bottom right)
- Recent searches (quick access)
- Suggested categories (based on store inventory)

**2. Search Results**
- Grid view (2-3 columns on tablet)
- Product image, name, price, availability badge
- Filter panel (collapsible)
- Sort options (relevance, price, availability)
- "Searching..." indicator with LLM insight ("Looking for red athletic shoes...")

**3. Product Detail**
- Hero image (swipeable gallery if multiple images)
- Product name, SKU, price (large, readable from distance)
- Availability (In Stock / Low Stock / Out of Stock)
- Variants (color, size selector)
- "Try On" button (if applicable)
- "Add to Quote/Order" button
- Specifications accordion

**4. Camera/Image Search**
- Full-screen camera viewfinder
- Capture button (large, centered bottom)
- Gallery upload option
- "Analyzing image..." progress with extracted features shown
- Quick transition to search results

**5. Virtual Try-On**
- Full-screen camera with overlay
- Product overlay on customer
- Capture/save button
- Share options (email, SMS)
- Switch products while in try-on mode

**6. Customer History**
- Customer header (name, photo, loyalty status)
- Timeline view of interactions
- Tabs: Searches, Try-Ons, Purchases
- Quick "Repeat Search" action
- "Send Follow-Up" button

### 9.3 Design Principles

**Speed First**:
- Associates work with customers standing beside them
- Maximum 2-3 seconds from query to results
- Optimistic UI updates
- Background loading

**Touch-Optimized**:
- Minimum touch target: 44x44 points (iOS), 48x48 dp (Android)
- Large, finger-friendly buttons
- Swipe gestures for navigation
- No hover states (touch-only)

**Accessible**:
- High contrast mode support
- Voice input for search (accessibility + convenience)
- Screen reader compatible
- Minimum font size: 16pt for body text

**Offline Support** (Phase 2):
- Cache frequently searched products
- Basic catalog browsing without connectivity
- Queue actions (add to quote) for sync when online

**Contextual Help**:
- First-time user tour
- Tooltips on advanced features
- In-app help button
- Example searches shown in empty state

### 9.4 Performance Targets

**Search Performance**:
- Text search: < 2 seconds (P95)
- Image search: < 5 seconds (P95, including LLM processing)
- Product detail load: < 1 second

**LLM Response Times**:
- GPT-4V image analysis: 3-4 seconds
- Query generation: 1-2 seconds
- Embedding generation: < 1 second

**Caching Strategy**:
- Product data: 5-minute cache in Power Apps
- LLM responses: Permanent cache (invalidate on schema change)
- Embeddings: Regenerate weekly

---

## 10. Deployment Model

### Phase 1 (MVP) - 3 months
**Scope**: Basic text and image search

**Features**:
- Text search with natural language understanding (LLM + RAG)
- Basic image search (feature extraction → text query)
- Integration with F&O product catalog
- Tablet-optimized Power App UI
- Search history tracking

**Technical Deliverables**:
- Power App (Canvas App)
- X++ services: ProductSearchService, LLMIntegrationService
- Custom tables: RitaSearchSession, RitaProductEnrichment
- OpenAI integration with caching
- RAG system for F&O schema

**Success Metrics**:
- Search accuracy: >80% relevance in user testing
- Response time: <3 seconds for text search
- User adoption: 50% of sales associates using weekly

### Phase 2 - 3 months
**Scope**: Enhanced search and customer history

**Features**:
- Semantic re-ranking with embeddings
- Customer history and session replay
- Virtual try-on (basic, using external SDK)
- Follow-up recommendations
- Analytics dashboard for managers

**Technical Deliverables**:
- Embedding-based search
- RitaTryOnSession table and workflows
- Customer history UI
- Manager analytics screen
- Batch job for product enrichment

**Success Metrics**:
- Search accuracy: >90% relevance
- Conversion rate: 20% increase in quote-to-order
- Try-on usage: 30% of applicable product views

### Phase 3 - 3 months
**Scope**: Advanced features and optimization

**Features**:
- Offline mode (cached catalog)
- Advanced AR try-on features
- Personalized recommendations based on customer history
- Multi-language support
- Voice-only search mode

**Technical Deliverables**:
- Offline sync framework
- Advanced AR SDK integration
- Recommendation engine (LLM-based)
- Localization framework

**Success Metrics**:
- Offline usage: 20% of sessions start offline
- Recommendation click-through: >15%
- Customer satisfaction: >4.5/5

---

## 11. Open Questions & Decisions Needed

### 11.1 F&O Environment

1. **F&O Version**: Which version/update of D365 F&O will be used?
   - Impacts available OData features and Dataverse virtual tables

2. **Environment**: Cloud-hosted or on-premises?
   - Cloud preferred for easier OpenAI integration

3. **Legal Entity/Company**: Single company or multi-company scenarios?
   - Affects data filtering and security

4. **Product Catalog Size**: How many products?
   - <1,000: Simple caching
   - 1,000-10,000: Indexed search
   - >10,000: Advanced optimization needed

### 11.2 Product Categories

1. **Which retail categories** will this support?
   - Fashion/Apparel: ✓ (high priority - visual search important)
   - Electronics: ? (specs more important than images)
   - Home Goods: ? (mix of visual and specs)
   - Jewelry: ✓ (try-on critical)
   - Eyewear: ✓ (try-on critical)

2. **Variant complexity**: How many dimensions?
   - Size, Color only: Simple
   - Size, Color, Style, Configuration: Complex (affects query generation)

### 11.3 LLM Strategy

1. **Model Selection**:
   - GPT-4 Turbo: Higher cost, better accuracy
   - GPT-3.5 Turbo: Lower cost, faster, good enough for simple queries
   - Recommendation: Use GPT-4 for image analysis, GPT-3.5 for text queries with fallback to GPT-4

2. **OpenAI Alternatives**:
   - Azure OpenAI Service: Better integration with Azure, data residency guarantees
   - Direct OpenAI API: Faster updates, more models
   - Recommendation: Azure OpenAI Service for production

3. **Embedding Model**:
   - text-embedding-3-large: 3072 dimensions, best quality
   - text-embedding-3-small: 1536 dimensions, cheaper
   - Recommendation: Start with small, evaluate if quality is sufficient

### 11.4 Try-On Technology

1. **AR SDK Selection**:
   - Banuba Face AR SDK
   - Jeeliz
   - Custom WebGL solution
   - Recommendation: Evaluate based on product categories (glasses vs jewelry vs hats)

2. **Try-On Deployment**:
   - Cloud-based processing (send image to service)
   - On-device processing (WebGL/WebAssembly)
   - Hybrid (pose detection in cloud, rendering on device)

### 11.5 Data & Privacy

1. **Data Residency**: Where should customer images be stored?
   - Same region as F&O instance
   - Need GDPR compliance (EU data stays in EU)

2. **Consent Management**:
   - Explicit opt-in for image capture?
   - Implied consent with notice?
   - Recommendation: Explicit consent with clear notice

3. **Image Retention**:
   - Try-on images: 30 days (proposed)
   - Search images: Immediate deletion after feature extraction?
   - Recommendation: Confirm with legal team

### 11.6 Performance & Scale

1. **Expected Usage**:
   - How many stores?
   - How many concurrent users?
   - Searches per day?
   - Impacts: OpenAI rate limits, caching strategy, infrastructure sizing

2. **LLM Rate Limits**:
   - OpenAI TPM (tokens per minute) limits
   - May need multiple API keys or Azure OpenAI with higher quotas

---

## 12. Technical Risks & Mitigations

### Risk 1: LLM Response Latency
**Impact**: Poor user experience if searches take >5 seconds

**Mitigations**:
- Aggressive caching (RitaLLMCache)
- Use faster models (GPT-3.5) where appropriate
- Streaming responses for long operations
- Optimistic UI (show "Searching for red sneakers..." immediately)

### Risk 2: LLM Hallucination/Incorrect Queries
**Impact**: Irrelevant search results, user frustration

**Mitigations**:
- Structured output via function calling (reduces hallucination)
- X++ validation of query parameters before execution
- Fallback to simple keyword search if LLM query fails
- User feedback mechanism ("Was this helpful?")
- Continuous monitoring and prompt tuning

### Risk 3: OpenAI API Availability
**Impact**: Service outage breaks search functionality

**Mitigations**:
- Fallback to keyword-based search (without LLM)
- Cache frequently used queries
- Azure OpenAI Service SLA (99.9%)
- Circuit breaker pattern (fail gracefully)

### Risk 4: Cost Overruns
**Impact**: LLM usage costs exceed budget

**Mitigations**:
- Per-user cost tracking
- Cache aggressively (hit rate >70% target)
- Use cheaper models where sufficient
- Set budget alerts in Azure
- Consider fine-tuned smaller models for F&O schema

### Risk 5: F&O Table Schema Changes
**Impact**: RAG context becomes outdated, queries break

**Mitigations**:
- Schema change detection job (weekly)
- Versioned RAG documents
- Automatic RAG update pipeline
- Fallback to previous schema version if errors spike

### Risk 6: Power Apps Performance
**Impact**: Slow UI, poor user experience

**Mitigations**:
- Lazy loading of images
- Virtual scrolling for long result lists
- Minimize round-trips to X++ (batch operations)
- Client-side caching of product data

---

## 13. Success Metrics

### Business Metrics

**Adoption**:
- Active users (sales associates using weekly): Target 80%
- Searches per associate per day: Target 10+
- Try-ons per week: Target 50+ (varies by product category)

**Revenue Impact**:
- Conversion rate increase: Target 15-20%
- Average order value: Track change
- Quote-to-order conversion: Target 10% improvement

**Efficiency**:
- Time to find product: Target <2 minutes (vs 5+ minutes manual)
- Successful search rate: Target >85%

### Technical Metrics

**Performance**:
- Search latency P95: <3 seconds (text), <5 seconds (image)
- App launch time: <2 seconds
- Cache hit rate: >70%

**Quality**:
- Search relevance (user feedback): >4/5 stars
- LLM query accuracy: >90% (manual evaluation)
- System uptime: >99.5%

**Cost**:
- OpenAI cost per search: Target <$0.05
- Total monthly LLM cost: Track and optimize

### User Experience Metrics

**Satisfaction**:
- Net Promoter Score (NPS): Target >50
- User satisfaction rating: >4/5
- Feature usage (% of users using image search): Target 40%

**Support**:
- Support tickets related to Rita: Track trend
- Training time for new associates: Target <30 minutes

---

## 14. Implementation Roadmap

### Pre-Development (2 weeks)
- Set up F&O environment
- Verify Dataverse tables availability (EcoResProduct, InventTable, etc.)
- Create Azure OpenAI Service instance
- Define security roles and permissions
- Finalize RAG schema documentation

### Phase 1: MVP (12 weeks)

**Weeks 1-2**: Foundation
- Set up development environment
- Create custom Dataverse tables
- Implement X++ base classes
- Set up OpenAI integration
- Create RAG document store

**Weeks 3-5**: Text Search
- Implement RAG + Function Calling pipeline
- Build X++ ProductSearchService
- Create OData query builder
- Develop Power App search UI
- Test with sample queries

**Weeks 6-8**: Image Search
- Implement GPT-4V integration
- Build image feature extraction
- Connect to text search pipeline
- Create camera capture UI
- Test with sample images

**Weeks 9-10**: Integration & Enrichment
- Implement product enrichment batch job
- Build search history tracking
- Create caching layer
- Integrate with F&O sales workflows

**Weeks 11-12**: Testing & Launch
- User acceptance testing
- Performance optimization
- Security review
- Associate training
- Pilot launch (1-2 stores)

### Phase 2: Enhancement (12 weeks)

**Weeks 13-16**: Semantic Search
- Implement embedding generation
- Build semantic re-ranking
- Optimize vector similarity search
- A/B test vs keyword search

**Weeks 17-20**: Customer History & Try-On
- Build customer history UI
- Implement try-on sessions
- Integrate AR SDK
- Create follow-up recommendation engine

**Weeks 21-24**: Analytics & Optimization
- Manager analytics dashboard
- Search analytics and insights
- LLM prompt optimization
- Cost optimization

### Phase 3: Advanced (12 weeks)

**Weeks 25-28**: Offline & Advanced AR
- Implement offline sync
- Advanced AR features
- Offline-first architecture

**Weeks 29-32**: Personalization
- LLM-based recommendations
- Customer preference learning
- Personalized search results

**Weeks 33-36**: Scale & Polish
- Multi-language support
- Performance optimization at scale
- Full rollout to all stores

---

## Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-09 | Initial | First draft - Power Apps + Azure Cognitive Services |
| 2.0 | 2026-02-10 | Revision | Major architecture change: F&O + X++ + LLM-first approach, RAG + Function Calling, detailed technical specification |

---

## Appendices

### Appendix A: Sample LLM Prompts

**System Prompt for Query Generation**:
```
You are a product search assistant for Dynamics 365 Finance & Operations.
Convert natural language queries into structured search parameters.

Available product attributes:
- Categories: {category_list}
- Colors: {color_code_mapping}
- Sizes: {size_code_mapping}
- Brands: {brand_list}

Always return valid structured output using the buildProductQuery function.
If uncertain about a parameter, use null rather than guessing.
```

**Image Analysis Prompt**:
```
Analyze this product image and extract structured features.
Return JSON with:
- productType: specific product category
- primaryColor: main color
- accentColors: additional colors (array)
- material: visual material (leather, canvas, metal, etc.)
- style: design style (modern, classic, athletic, etc.)
- pattern: patterns or designs
- formality: casual/business/formal
- features: notable features (array)

Be specific and descriptive to enable accurate product matching.
```

### Appendix B: F&O Table Relationships

```
EcoResProduct (Product Master)
    ├── EcoResProductTranslation (Localized names)
    ├── InventTable (Item details)
    │   ├── InventTableModule (Sales/Purchase pricing)
    │   └── InventDim (Variants)
    │       └── InventSum (On-hand inventory)
    ├── EcoResProductImage (Images)
    └── EcoResProductCategory (Category assignments)
        └── EcoResCategory (Category hierarchy)
```

### Appendix C: API Examples

**Text Search Request** (Power App → X++ Custom API):
```json
POST /api/rita/search/text
{
  "query": "red sneakers under $100",
  "filters": {
    "inStockOnly": true,
    "maxResults": 20
  }
}
```

**Image Search Request**:
```json
POST /api/rita/search/image
{
  "imageBase64": "data:image/jpeg;base64,/9j/4AAQ...",
  "filters": {
    "priceMax": 150,
    "inStockOnly": true
  }
}
```

**Search Response**:
```json
{
  "results": [
    {
      "productId": "PROD-12345",
      "itemId": "SHOE-RED-001",
      "name": "Nike Air Max Red",
      "price": 89.99,
      "currency": "USD",
      "imageUrl": "https://...",
      "availability": "In Stock",
      "availableQuantity": 15,
      "variants": [
        {"size": "9", "color": "Red", "inStock": true},
        {"size": "10", "color": "Red", "inStock": true}
      ],
      "relevanceScore": 0.95
    }
  ],
  "totalResults": 8,
  "searchMetadata": {
    "queryGenerated": "category=Athletic Footwear, color=RED01, priceMax=100",
    "llmModel": "gpt-4-turbo",
    "searchTimeMs": 245
  }
}
```
