// API base URL
const API_BASE = window.location.origin;

// State
let selectedImage = null;
let availableFilters = { categories: [], brands: [], priceRange: {} };

// ============================================================================
// INITIALIZATION
// ============================================================================

document.addEventListener('DOMContentLoaded', async () => {
  setupTabs();
  setupTextSearch();
  setupImageSearch();
  await loadFilters();

  // Perform initial search to show all products
  performTextSearch();
});

// ============================================================================
// TAB MANAGEMENT
// ============================================================================

function setupTabs() {
  const tabs = document.querySelectorAll('.search-tab');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      // Update active tab
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      // Show corresponding content
      const tabName = tab.dataset.tab;
      document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
      });
      document.getElementById(`${tabName}-tab`).classList.add('active');

      // Hide results when switching tabs
      document.getElementById('results-container').style.display = 'none';
    });
  });
}

// ============================================================================
// TEXT SEARCH
// ============================================================================

function setupTextSearch() {
  const form = document.getElementById('text-search-form');
  const filters = [
    document.getElementById('category-filter'),
    document.getElementById('brand-filter'),
    document.getElementById('min-price'),
    document.getElementById('max-price'),
    document.getElementById('availability-filter')
  ];

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    performTextSearch();
  });

  // Trigger search when filters change
  filters.forEach(filter => {
    filter.addEventListener('change', () => {
      performTextSearch();
    });
  });

  // Real-time search as user types (debounced)
  let searchTimeout;
  document.getElementById('search-query').addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      performTextSearch();
    }, 300);
  });
}

async function performTextSearch() {
  const query = document.getElementById('search-query').value;
  const category = document.getElementById('category-filter').value;
  const brand = document.getElementById('brand-filter').value;
  const minPrice = document.getElementById('min-price').value;
  const maxPrice = document.getElementById('max-price').value;
  const availability = document.getElementById('availability-filter').value;

  // Build query params
  const params = new URLSearchParams();
  if (query) params.append('q', query);
  if (category) params.append('category', category);
  if (brand) params.append('brand', brand);
  if (minPrice) params.append('minPrice', minPrice);
  if (maxPrice) params.append('maxPrice', maxPrice);
  if (availability) params.append('availability', availability);

  showLoading();

  try {
    const response = await fetch(`${API_BASE}/api/search/text?${params}`);
    const data = await response.json();

    if (data.success) {
      displayResults(data.products, data.count);
    } else {
      showError(data.error || 'Search failed');
    }
  } catch (error) {
    showError('Failed to connect to server. Make sure the API is running.');
    console.error('Search error:', error);
  }
}

// ============================================================================
// IMAGE SEARCH
// ============================================================================

function setupImageSearch() {
  const form = document.getElementById('image-search-form');
  const uploadArea = document.getElementById('upload-area');
  const imageInput = document.getElementById('image-input');
  const imagePreview = document.getElementById('image-preview');
  const searchBtn = document.getElementById('image-search-btn');

  // Click to upload
  uploadArea.addEventListener('click', () => {
    imageInput.click();
  });

  // Handle file selection
  imageInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      handleImageFile(file);
    }
  });

  // Drag and drop
  uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.classList.add('dragover');
  });

  uploadArea.addEventListener('dragleave', () => {
    uploadArea.classList.remove('dragover');
  });

  uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('dragover');

    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      handleImageFile(file);
    }
  });

  // Form submission
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (selectedImage) {
      performImageSearch(selectedImage);
    }
  });
}

function handleImageFile(file) {
  selectedImage = file;

  // Show preview
  const reader = new FileReader();
  reader.onload = (e) => {
    const preview = document.getElementById('image-preview');
    preview.src = e.target.result;
    preview.style.display = 'block';
  };
  reader.readAsDataURL(file);

  // Enable search button
  document.getElementById('image-search-btn').disabled = false;
}

async function performImageSearch(imageFile) {
  showLoading();

  const formData = new FormData();
  formData.append('image', imageFile);

  try {
    const response = await fetch(`${API_BASE}/api/search/image`, {
      method: 'POST',
      body: formData
    });

    const data = await response.json();

    if (data.success) {
      displayResults(data.products, data.count, data.mock);

      if (data.mock) {
        showMockNotice();
      }
    } else {
      showError(data.error || 'Image search failed');
    }
  } catch (error) {
    showError('Failed to connect to server. Make sure the API is running.');
    console.error('Image search error:', error);
  }
}

// ============================================================================
// FILTERS
// ============================================================================

async function loadFilters() {
  try {
    const response = await fetch(`${API_BASE}/api/filters`);
    const data = await response.json();

    if (data.success) {
      availableFilters = data.filters;
      populateFilterDropdowns();
    }
  } catch (error) {
    console.error('Failed to load filters:', error);
  }
}

function populateFilterDropdowns() {
  // Categories
  const categorySelect = document.getElementById('category-filter');
  availableFilters.categories.forEach(category => {
    const option = document.createElement('option');
    option.value = category;
    option.textContent = category;
    categorySelect.appendChild(option);
  });

  // Brands
  const brandSelect = document.getElementById('brand-filter');
  availableFilters.brands.forEach(brand => {
    const option = document.createElement('option');
    option.value = brand;
    option.textContent = brand;
    brandSelect.appendChild(option);
  });

  // Price range placeholders
  const minPrice = document.getElementById('min-price');
  const maxPrice = document.getElementById('max-price');
  if (availableFilters.priceRange) {
    minPrice.placeholder = `Min ($${availableFilters.priceRange.min})`;
    maxPrice.placeholder = `Max ($${availableFilters.priceRange.max})`;
  }
}

// ============================================================================
// DISPLAY RESULTS
// ============================================================================

function displayResults(products, count, isMock = false) {
  const container = document.getElementById('results-container');
  const content = document.getElementById('results-content');
  const countElem = document.getElementById('results-count');

  container.style.display = 'block';
  countElem.textContent = `${count} product${count !== 1 ? 's' : ''} found`;

  // Clear previous results
  content.innerHTML = '';

  if (products.length === 0) {
    content.innerHTML = '<p style="text-align: center; color: #999; padding: 2rem;">No products found. Try adjusting your search or filters.</p>';
    return;
  }

  // Create grid
  const grid = document.createElement('div');
  grid.className = 'products-grid';

  products.forEach(product => {
    const card = createProductCard(product, isMock);
    grid.appendChild(card);
  });

  content.appendChild(grid);
}

function createProductCard(product, showMatchScore = false) {
  const card = document.createElement('div');
  card.className = 'product-card';

  const availabilityClass = product.availability === 'In Stock' ? 'in-stock' : 'low-stock';

  card.innerHTML = `
    <div class="product-image">👓</div>
    <div class="product-info">
      <div class="product-name">${escapeHtml(product.name)}</div>
      <div class="product-brand">${escapeHtml(product.brand)}</div>
      <div class="product-description">${escapeHtml(product.description)}</div>
      <div class="product-footer">
        <div class="product-price">$${product.price.toFixed(2)}</div>
        <span class="badge ${availabilityClass}">${product.availability}</span>
      </div>
      ${showMatchScore && product.matchScore ? `<div class="match-score">Match: ${product.matchScore.toFixed(1)}</div>` : ''}
    </div>
  `;

  card.addEventListener('click', () => {
    showProductDetails(product);
  });

  return card;
}

function showProductDetails(product) {
  alert(`Product Details:\n\nName: ${product.name}\nSKU: ${product.sku}\nBrand: ${product.brand}\nPrice: $${product.price}\nCategory: ${product.category}\n\nDescription: ${product.description}\n\nAttributes:\n${Object.entries(product.attributes).map(([key, value]) => `  ${key}: ${value}`).join('\n')}\n\nInventory: ${product.inventory_count} units`);
}

// ============================================================================
// UI HELPERS
// ============================================================================

function showLoading() {
  const container = document.getElementById('results-container');
  const content = document.getElementById('results-content');

  container.style.display = 'block';
  document.getElementById('results-count').textContent = 'Searching...';
  document.getElementById('error-message').innerHTML = '';
  document.getElementById('mock-notice').innerHTML = '';

  content.innerHTML = `
    <div class="loading">
      <div class="spinner"></div>
      <p>Searching catalog...</p>
    </div>
  `;
}

function showError(message) {
  const errorDiv = document.getElementById('error-message');
  errorDiv.innerHTML = `<div class="error">⚠️ ${escapeHtml(message)}</div>`;
  document.getElementById('results-content').innerHTML = '';
}

function showMockNotice() {
  const noticeDiv = document.getElementById('mock-notice');
  noticeDiv.innerHTML = `
    <div class="mock-notice">
      <strong>Note:</strong> Azure Computer Vision is not configured.
      Showing random products for testing.
      To enable AI-powered image search, configure Azure credentials in .env file.
    </div>
  `;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
