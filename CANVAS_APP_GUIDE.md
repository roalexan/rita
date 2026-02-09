# Rita Canvas App Implementation Guide

This guide provides step-by-step instructions for building the Rita Retail Intelligence & Try-On Assistant as a Canvas App in Power Apps, integrated with Dynamics 365.

---

## Overview

**What you'll build:**
- Canvas App with text and image search capabilities
- Integration with the backend APIs (server.js)
- Connection to Dynamics 365 for product catalog and customer data
- Tablet-optimized UI for retail associates

**Prerequisites:**
- Power Apps license (Premium for custom connectors)
- Dynamics 365 Sales/CRM environment
- Backend API deployed and accessible (server.js running)
- Azure subscription (for Computer Vision - optional)

---

## Phase 1: Create Custom Connector for Backend API

### Step 1: Create Custom Connector

1. Go to **Power Apps** → **Data** → **Custom Connectors** → **+ New custom connector** → **Create from blank**

2. **General Tab:**
   - **Connector name:** RitaAPI
   - **Host:** `your-api-domain.com` (or `localhost:3000` for testing)
   - **Base URL:** `/api`

3. **Security Tab:**
   - **Authentication type:** No authentication (for MVP)
   - *(For production: Use API Key or OAuth 2.0)*

4. **Definition Tab** - Add the following actions:

#### Action 1: Text Search

- **Summary:** Search products by text
- **Operation ID:** SearchText
- **Visibility:** important

**Request:**
- Method: `GET`
- URL: `/search/text`
- Query parameters:
  - `q` (string, optional): Search query
  - `category` (string, optional): Filter by category
  - `brand` (string, optional): Filter by brand
  - `minPrice` (number, optional): Minimum price
  - `maxPrice` (number, optional): Maximum price
  - `availability` (string, optional): Availability status

**Response:**
```json
{
  "success": true,
  "count": 5,
  "products": [
    {
      "id": "string",
      "name": "string",
      "sku": "string",
      "description": "string",
      "category": "string",
      "brand": "string",
      "price": 0,
      "currency": "string",
      "availability": "string",
      "inventory_count": 0,
      "attributes": {},
      "image_url": "string",
      "tags": []
    }
  ]
}
```

#### Action 2: Image Search

- **Summary:** Search products by image
- **Operation ID:** SearchImage
- **Visibility:** important

**Request:**
- Method: `POST`
- URL: `/search/image`
- Body: `multipart/form-data`
  - `image` (file, required): Image file to search

**Response:** Same as Text Search

#### Action 3: Get Filters

- **Summary:** Get available filter options
- **Operation ID:** GetFilters
- **Visibility:** internal

**Request:**
- Method: `GET`
- URL: `/filters`

**Response:**
```json
{
  "success": true,
  "filters": {
    "categories": ["string"],
    "brands": ["string"],
    "priceRange": {
      "min": 0,
      "max": 0
    }
  }
}
```

5. **Test Tab:**
   - Test each operation to ensure connectivity
   - Save the connector

---

## Phase 2: Connect to Dynamics 365

### Step 1: Add Dynamics 365 Connection

1. In Power Apps Studio, go to **Data** → **Add data**
2. Search for **Microsoft Dataverse** (formerly Common Data Service)
3. Connect to your Dynamics 365 environment
4. Add the following tables:
   - **Products** (Dynamics product catalog entity)
   - **Accounts** (Customers)
   - **Opportunities** (Sales opportunities)
   - **Contacts** (Customer contacts)

### Step 2: Map Dynamics Product Fields

Ensure your Dynamics product entity has these fields (or map accordingly):
- Product ID
- Product Name
- Product Number (SKU)
- Description
- Price
- Current Stock
- Product Category
- Product Images

If these don't exist, you may need to customize the Product entity in Dynamics.

---

## Phase 3: Build the Canvas App UI

### Screen 1: Home Screen (SearchScreen)

**Layout:** Header + Search Bar + Results Grid

**Controls to add:**

1. **Header Rectangle:**
   - Name: `HeaderRect`
   - Fill: `RGBA(102, 126, 234, 1)` (Rita purple)
   - Height: `80`

2. **App Title Label:**
   - Name: `AppTitle`
   - Text: `"👁️ Rita - Retail Assistant"`
   - Font size: `24`
   - Color: `White`
   - Position: Inside HeaderRect

3. **Search Type Toggle:**
   - Name: `SearchTypeToggle`
   - Items: `["Text Search", "Image Search"]`
   - Default: `"Text Search"`

4. **Text Search Input:**
   - Name: `SearchInput`
   - HintText: `"Search for products..."`
   - Visible: `SearchTypeToggle.Selected.Value = "Text Search"`
   - OnChange: Trigger search (see formulas below)

5. **Image Upload Button:**
   - Name: `UploadImageBtn`
   - Text: `"📷 Upload Image"`
   - Visible: `SearchTypeToggle.Selected.Value = "Image Search"`
   - OnSelect: `AddMediaButton1.OnSelect` (use Add Media control)

6. **Category Dropdown:**
   - Name: `CategoryDropdown`
   - Items: `colCategories` (loaded from GetFilters)
   - AllowEmpty: `true`

7. **Brand Dropdown:**
   - Name: `BrandDropdown`
   - Items: `colBrands`
   - AllowEmpty: `true`

8. **Search Button:**
   - Name: `SearchBtn`
   - Text: `"🔍 Search"`
   - OnSelect: See formulas below

9. **Results Gallery:**
   - Name: `ProductsGallery`
   - Items: `colSearchResults`
   - Layout: `Gallery vertical with images`
   - Template size: `120`

**Gallery Template Contents:**
- Image: `ThisItem.image_url` (or placeholder icon)
- Product Name: `ThisItem.name`
- Brand: `ThisItem.brand`
- Price: `Text(ThisItem.price, "[$-en-US]$#,##0.00")`
- Availability Badge: `ThisItem.availability`

---

## Phase 4: Power Fx Formulas

### On App Start (App.OnStart)

```powerFx
// Load filter options from API
ClearCollect(
    colFilters,
    RitaAPI.GetFilters()
);

// Extract categories and brands into separate collections
ClearCollect(
    colCategories,
    colFilters.filters.categories
);

ClearCollect(
    colBrands,
    colFilters.filters.brands
);

// Initialize empty search results
ClearCollect(colSearchResults, []);

// Load all products initially (optional)
ClearCollect(
    colSearchResults,
    RitaAPI.SearchText("", "", "", 0, 999999, "").products
);
```

### Text Search (SearchBtn.OnSelect for Text Search)

```powerFx
// Perform text search with filters
ClearCollect(
    colSearchResults,
    RitaAPI.SearchText(
        SearchInput.Text,
        If(IsBlank(CategoryDropdown.Selected.Value), "", CategoryDropdown.Selected.Value),
        If(IsBlank(BrandDropdown.Selected.Value), "", BrandDropdown.Selected.Value),
        0,
        999999,
        ""
    ).products
);

// Notify user
Notify(
    "Found " & CountRows(colSearchResults) & " products",
    NotificationType.Success
);
```

### Real-time Search (SearchInput.OnChange)

```powerFx
// Debounced search (use Timer control for better performance)
If(
    Len(SearchInput.Text) >= 3,
    ClearCollect(
        colSearchResults,
        RitaAPI.SearchText(
            SearchInput.Text,
            If(IsBlank(CategoryDropdown.Selected.Value), "", CategoryDropdown.Selected.Value),
            If(IsBlank(BrandDropdown.Selected.Value), "", BrandDropdown.Selected.Value),
            0,
            999999,
            ""
        ).products
    )
);
```

### Image Search (SearchBtn.OnSelect for Image Search)

```powerFx
// Note: Image upload via custom connector requires special handling
// Use the Add Media control to capture/upload image

// Call image search API
ClearCollect(
    colSearchResults,
    RitaAPI.SearchImage(
        UploadedImage1.Image  // Reference to uploaded image control
    ).products
);

// Show mock notice if applicable
If(
    RitaAPI.SearchImage(UploadedImage1.Image).mock = true,
    Notify(
        "Azure Computer Vision not configured. Showing sample results.",
        NotificationType.Warning
    )
);
```

### Product Selection (ProductsGallery.OnSelect)

```powerFx
// Navigate to product detail screen
Navigate(
    ProductDetailScreen,
    ScreenTransition.Cover,
    {
        SelectedProduct: ThisItem
    }
);
```

---

## Phase 5: Product Detail Screen

Create a new screen: **ProductDetailScreen**

**Controls:**

1. **Back Button:**
   - OnSelect: `Navigate(SearchScreen, ScreenTransition.UnCover)`

2. **Product Image:**
   - Image: `SelectedProduct.image_url`

3. **Product Name Label:**
   - Text: `SelectedProduct.name`

4. **SKU Label:**
   - Text: `"SKU: " & SelectedProduct.sku`

5. **Price Label:**
   - Text: `Text(SelectedProduct.price, "[$-en-US]$#,##0.00")`

6. **Description Label:**
   - Text: `SelectedProduct.description`

7. **Attributes Table:**
   - Use Gallery or Labels to display:
     - Color, Material, Size, etc. from `SelectedProduct.attributes`

8. **Inventory Status:**
   - Text: `SelectedProduct.availability & " (" & SelectedProduct.inventory_count & " units)"`

9. **Add to Opportunity Button:**
   - Text: `"➕ Add to Opportunity"`
   - OnSelect: See Dynamics integration below

---

## Phase 6: Dynamics 365 Integration

### Create Opportunity from Product

```powerFx
// Button: Add to Opportunity
Patch(
    Opportunities,
    Defaults(Opportunities),
    {
        Name: "Product Inquiry - " & SelectedProduct.name,
        'Opportunity ID': GUID(),
        'Estimated Value': SelectedProduct.price,
        'Opportunity Product': {
            '@odata.type': "#Microsoft.Dynamics.CRM.product",
            productid: SelectedProduct.id
        },
        Customer: CurrentCustomer  // Assuming you have customer context
    }
);

Notify(
    "Opportunity created for " & SelectedProduct.name,
    NotificationType.Success
);

// Navigate back
Navigate(SearchScreen, ScreenTransition.UnCover);
```

### Save Search Session to Dynamics

Create a custom entity in Dynamics called **Search Sessions** with fields:
- Search Type (text/image)
- Search Query (text)
- Timestamp
- Customer (lookup to Contact/Account)
- Products Viewed (multi-lookup to Products)

```powerFx
// On search completion
Patch(
    'Search Sessions',
    Defaults('Search Sessions'),
    {
        'Search Type': SearchTypeToggle.Selected.Value,
        'Search Query': SearchInput.Text,
        Timestamp: Now(),
        Customer: CurrentCustomer,
        'Results Count': CountRows(colSearchResults)
    }
);
```

---

## Phase 7: Virtual Try-On (Phase 2 Feature)

**Note:** Virtual try-on requires additional Azure Face API or custom AR integration. For Canvas App, this is challenging to implement natively.

**Recommended approach:**
1. Use Camera control to capture customer photo
2. Send to external service (Azure Functions + Face API)
3. Display result image in Canvas App

**Alternative:** Link out to a separate web app for try-on, then return to Canvas App with session data.

---

## Phase 8: Offline Support (Phase 3 Feature)

### Download Products for Offline Use

```powerFx
// On App Start or when connected
If(
    Connection.Connected,
    ClearCollect(
        colOfflineProducts,
        RitaAPI.SearchText("", "", "", 0, 999999, "").products
    );
    Set(LastSyncTime, Now())
);

// Use colOfflineProducts when offline
If(
    Connection.Connected,
    RitaAPI.SearchText(...),
    Filter(colOfflineProducts, /* local search logic */)
);
```

---

## Phase 9: Security & Best Practices

### 1. Secure Custom Connector

- Use **API Key authentication** in production
- Store API keys in Azure Key Vault
- Reference secrets via environment variables

### 2. Role-Based Access

- Configure Dynamics security roles:
  - **Sales Associate:** Read products, create opportunities
  - **Manager:** Full access including analytics

### 3. Data Privacy

- Don't store customer images long-term
- Follow GDPR/CCPA compliance:
  - Get consent before capturing photos
  - Auto-delete images after 30 days

### 4. Performance Optimization

- Limit search results to 50-100 items
- Use pagination for large result sets
- Cache filter options locally

---

## Testing Checklist

- [ ] Text search returns relevant products
- [ ] Filters (category, brand, price) work correctly
- [ ] Image search accepts uploaded images
- [ ] Product details screen displays all information
- [ ] "Add to Opportunity" creates Dynamics record
- [ ] Search sessions are logged
- [ ] App works on tablet devices (test on Surface or iPad)
- [ ] Offline mode gracefully handles no connection
- [ ] Performance is acceptable (search < 2 seconds)

---

## Deployment

### 1. Publish Canvas App

- In Power Apps Studio: **File** → **Save** → **Publish**
- Share with sales team: **File** → **Share** → Add users/groups

### 2. Deploy Backend API

**Option A: Azure App Service**
```bash
# Deploy to Azure
az webapp up --name iris-api --resource-group iris-rg --runtime "NODE:18-lts"
```

**Option B: Azure Functions**
- Convert server.js routes to Azure Functions
- Deploy via VS Code Azure Functions extension

**Option C: On-Premises**
- Host on internal server
- Ensure Power Apps can reach the API (firewall rules)

### 3. Configure Azure Computer Vision

1. Create Computer Vision resource in Azure Portal
2. Copy API key and endpoint
3. Set environment variables on server:
   ```
   AZURE_COMPUTER_VISION_KEY=<your-key>
   AZURE_COMPUTER_VISION_ENDPOINT=<your-endpoint>
   ```

---

## Troubleshooting

### Issue: Custom connector fails to connect

**Solution:**
- Check CORS settings in server.js (`ALLOWED_ORIGINS`)
- Verify API is accessible from Power Apps (not blocked by firewall)
- Test API directly with Postman first

### Issue: Image search returns mock results

**Solution:**
- Verify Azure Computer Vision credentials are set
- Check server logs for API call errors
- Ensure image format is supported (JPEG, PNG)

### Issue: Dynamics integration fails

**Solution:**
- Verify Dataverse connection permissions
- Check entity names match exactly (case-sensitive)
- Use Dataverse table names, not display names

### Issue: Performance is slow

**Solution:**
- Reduce `colSearchResults` size (limit to 50 items)
- Use `concurrent: false` in ClearCollect for large datasets
- Enable caching in custom connector

---

## Next Steps

### Phase 2 Enhancements:
1. **Virtual Try-On:** Integrate Azure Face API for AR overlay
2. **Personalized Recommendations:** Use customer purchase history
3. **Barcode Scanner:** Add barcode scanning for quick product lookup

### Phase 3 Advanced Features:
1. **Voice Search:** Use Azure Speech Services
2. **Multi-language Support:** Translate UI and product descriptions
3. **Analytics Dashboard:** Track search patterns and popular products

---

## Resources

- [Power Apps Documentation](https://docs.microsoft.com/en-us/powerapps/)
- [Custom Connectors Guide](https://docs.microsoft.com/en-us/connectors/custom-connectors/)
- [Azure Computer Vision API](https://docs.microsoft.com/en-us/azure/cognitive-services/computer-vision/)
- [Dynamics 365 Integration](https://docs.microsoft.com/en-us/powerapps/maker/canvas-apps/connections/connection-dynamics-crmonline)

---

## Support

For questions or issues:
1. Check server logs: `npm run dev` (shows API errors)
2. Test API directly: `curl http://localhost:3000/api/health`
3. Review Power Apps Monitor: **View** → **Monitor** in Power Apps Studio

---

**Last Updated:** 2026-02-09
