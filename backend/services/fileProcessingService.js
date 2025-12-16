const fs = require('fs').promises;
const path = require('path');
const pdf = require('pdf-parse');
const mammoth = require('mammoth');
const supabase = require('../config/supabase');

/**
 * Regex patterns for product field detection
 * These patterns use CONTAINS logic - if the field name contains the keyword, it matches
 * Example: "quantity_stock" will match stock pattern, "product_name_en" will match name pattern
 */
const FIELD_PATTERNS = {
  // Name field patterns - CONTAINS: name, title, product, item
  // Matches: product_name, productName, item_name, name_en, product_title, etc.
  name: /(name|title|product|item)/i,
  
  // Price field patterns - CONTAINS: price, cost, amount, rate, mrp
  // Matches: unit_price, selling_price, price_usd, cost_price, mrp_value, etc.
  price: /(price|cost|amount|rate|mrp)/i,
  
  // Stock field patterns - CONTAINS: stock, quantity, qty, inventory, available
  // Matches: stock_quantity, quantity_stock, available_stock, inventory_count, etc.
  stock: /(stock|quantity|qty|inventory|available|units)/i,
  
  // Currency field patterns - CONTAINS: currency, curr
  // Matches: currency_code, price_currency, curr_type, etc.
  currency: /(currency|curr)/i,
  
  // ID field patterns - CONTAINS: id, sku, code, barcode
  // Matches: product_id, item_id, sku_code, barcode_value, etc.
  id: /(\bid\b|sku|code|barcode)/i,
  
  // Description field patterns - CONTAINS: description, desc, details, info
  // Matches: product_description, desc_en, item_details, etc.
  description: /(description|desc|details|info|about)/i,
  
  // Category field patterns - CONTAINS: category, cat, type
  // Matches: product_category, category_name, item_type, etc.
  category: /(category|cat\b|type)/i
};

/**
 * Required fields for product data (for documentation/error messages)
 */
const REQUIRED_PRODUCT_FIELDS = {
  nameFields: ['name', 'product_name', 'productName', 'title', 'item', 'item_name', 'itemName'],
  priceFields: ['price', 'unit_price', 'unitPrice', 'cost', 'amount', 'rate'],
  stockFields: ['stock', 'quantity', 'qty', 'stock_quantity', 'inventory', 'available'],
  idFields: ['id', 'product_id', 'productId', 'sku', 'item_id', 'itemId'],
  currencyFields: ['currency', 'currency_code', 'currencyCode']
};

/**
 * Extract text from PDF
 */
const extractTextFromPDF = async (fileBuffer) => {
  try {
    const data = await pdf(fileBuffer);
    return data.text;
  } catch (error) {
    console.error('Error extracting text from PDF:', error);
    throw new Error('Failed to extract text from PDF');
  }
};

/**
 * Extract text from DOCX
 */
const extractTextFromDOCX = async (fileBuffer) => {
  try {
    const result = await mammoth.extractRawText({ buffer: fileBuffer });
    return result.value;
  } catch (error) {
    console.error('Error extracting text from DOCX:', error);
    throw new Error('Failed to extract text from DOCX');
  }
};

/**
 * Extract text from TXT
 */
const extractTextFromTXT = async (fileBuffer) => {
  try {
    return fileBuffer.toString('utf-8');
  } catch (error) {
    console.error('Error extracting text from TXT:', error);
    throw new Error('Failed to extract text from TXT');
  }
};

/**
 * Parse CSV and convert to text
 */
const extractTextFromCSV = async (fileBuffer) => {
  try {
    const csvText = fileBuffer.toString('utf-8');
    const lines = csvText.split('\n').filter(line => line.trim());

    if (lines.length === 0) {
      return '';
    }

    // Parse CSV with proper handling of quoted values
    const parseCSVLine = (line) => {
      const result = [];
      let current = '';
      let inQuotes = false;

      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          result.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      result.push(current.trim());
      return result;
    };

    const headers = parseCSVLine(lines[0]);
    const textLines = [`Product Catalog\n${'='.repeat(50)}`];
    textLines.push(`\nColumns: ${headers.join(', ')}\n`);

    for (let i = 1; i < lines.length; i++) {
      const values = parseCSVLine(lines[i]);
      if (values.length === headers.length) {
        textLines.push(`\nProduct ${i}:`);
        headers.forEach((header, idx) => {
          if (values[idx]) {
            textLines.push(`  ${header}: ${values[idx]}`);
          }
        });
      }
    }

    return textLines.join('\n');
  } catch (error) {
    console.error('Error extracting text from CSV:', error);
    throw new Error('Failed to extract text from CSV');
  }
};

/**
 * Parse JSON and convert to intelligent chunks
 * Returns array of chunks instead of single text, so each item gets its own chunk
 */
const extractTextFromJSON = async (fileBuffer) => {
  try {
    const jsonData = JSON.parse(fileBuffer.toString('utf-8'));

    // Convert JSON object to readable text format
    const formatObject = (obj, indent = 0) => {
      let text = '';
      const indentStr = '  '.repeat(indent);

      if (typeof obj === 'object' && obj !== null && !Array.isArray(obj)) {
        for (const [key, value] of Object.entries(obj)) {
          if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
            text += `${indentStr}${key}:\n${formatObject(value, indent + 1)}`;
          } else if (Array.isArray(value)) {
            text += `${indentStr}${key}:\n`;
            value.forEach((item, idx) => {
              if (typeof item === 'object') {
                text += `${indentStr}  Item ${idx + 1}:\n${formatObject(item, indent + 2)}`;
              } else {
                text += `${indentStr}  - ${item}\n`;
              }
            });
          } else {
            text += `${indentStr}${key}: ${value}\n`;
          }
        }
      }
      return text;
    };

    // Extract individual items as chunks for better semantic search
    const chunks = [];

    if (Array.isArray(jsonData)) {
      // Array of items (e.g., products) - create one chunk per item
      jsonData.forEach((item, idx) => {
        let itemText = `Item ${idx + 1}:\n`;
        itemText += formatObject(item, 1);
        chunks.push(itemText.trim());
      });
    } else if (typeof jsonData === 'object') {
      // Check if it's a products structure
      if (jsonData.products && Array.isArray(jsonData.products)) {
        jsonData.products.forEach((product, idx) => {
          let productText = `Product ${idx + 1}:\n`;
          productText += formatObject(product, 1);
          chunks.push(productText.trim());
        });
      } else if (jsonData.items && Array.isArray(jsonData.items)) {
        jsonData.items.forEach((item, idx) => {
          let itemText = `Item ${idx + 1}:\n`;
          itemText += formatObject(item, 1);
          chunks.push(itemText.trim());
        });
      } else {
        // General object - treat as single chunk
        chunks.push(formatObject(jsonData).trim());
      }
    } else {
      chunks.push(String(jsonData));
    }

    // Create full text from all chunks for processing
    const fullText = chunks.join('\n\n');

    return { text: fullText, chunks: chunks };
  } catch (error) {
    console.error('Error extracting text from JSON:', error);
    throw new Error('Failed to extract text from JSON');
  }
};

/**
 * Clean and normalize text
 */
const cleanText = (text) => {
  if (!text) return '';
  
  return text
    .replace(/\s+/g, ' ') // Replace multiple spaces with single space
    .replace(/\n{3,}/g, '\n\n') // Replace multiple newlines with double newline
    .trim();
};

/**
 * Chunk text into smaller pieces with overlap
 */
const chunkText = (text, chunkSize = 500, overlap = 100) => {
  if (!text) return [];
  
  const words = text.split(/\s+/);
  const chunks = [];
  let currentChunk = [];
  let currentLength = 0;

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const wordLength = word.length + 1; // +1 for space

    if (currentLength + wordLength > chunkSize && currentChunk.length > 0) {
      // Save current chunk
      chunks.push(currentChunk.join(' '));
      
      // Start new chunk with overlap
      const overlapWords = currentChunk.slice(-Math.floor(overlap / 10)); // Approximate overlap
      currentChunk = [...overlapWords, word];
      currentLength = overlapWords.join(' ').length + wordLength;
    } else {
      currentChunk.push(word);
      currentLength += wordLength;
    }
  }

  // Add remaining chunk
  if (currentChunk.length > 0) {
    chunks.push(currentChunk.join(' '));
  }

  return chunks.filter(chunk => chunk.trim().length > 0);
};

/**
 * Process uploaded file and extract text
 */
const processFile = async (fileBuffer, fileName, fileType) => {
  try {
    let text = '';
    let chunks = [];

    switch (fileType.toLowerCase()) {
      case 'pdf':
        text = await extractTextFromPDF(fileBuffer);
        chunks = chunkText(text, 500, 100);
        break;
      case 'docx':
      case 'doc':
        text = await extractTextFromDOCX(fileBuffer);
        chunks = chunkText(text, 500, 100);
        break;
      case 'txt':
      case 'text':
        text = await extractTextFromTXT(fileBuffer);
        chunks = chunkText(text, 500, 100);
        break;
      case 'csv':
        text = await extractTextFromCSV(fileBuffer);
        chunks = chunkText(text, 500, 100);
        break;
      case 'json':
        // JSON gets intelligent item-based chunking
        const jsonResult = await extractTextFromJSON(fileBuffer);
        text = jsonResult.text;
        chunks = jsonResult.chunks;
        break;
      default:
        throw new Error(`Unsupported file type: ${fileType}`);
    }

    // Clean text
    const cleanedText = cleanText(text);

    // For non-JSON files, apply word-based chunking if not already chunked
    if (chunks.length === 0) {
      chunks = chunkText(cleanedText, 500, 100);
    }

    return {
      text: cleanedText,
      chunks: chunks,
      chunkCount: chunks.length
    };
  } catch (error) {
    console.error('Error processing file:', error);
    throw error;
  }
};

/**
 * Save document to database
 */
const saveDocument = async (userUuid, fileName, fileType, fileSize, fileUrl = null) => {
  try {
    const { data, error } = await supabase
      .from('documents')
      .insert([
        {
          user_uuid: userUuid,
          file_name: fileName,
          file_type: fileType,
          file_size: fileSize,
          file_url: fileUrl,
          status: 'processing'
        }
      ])
      .select()
      .single();

    if (error) {
      console.error('Error saving document:', error);
      throw new Error(error.message || 'Failed to save document');
    }

    return data;
  } catch (error) {
    console.error('Error in saveDocument:', error);
    throw error;
  }
};

/**
 * Update document status
 */
const updateDocumentStatus = async (documentId, status) => {
  try {
    const { data, error } = await supabase
      .from('documents')
      .update({ status })
      .eq('id', documentId)
      .select()
      .single();

    if (error) {
      console.error('Error updating document status:', error);
      throw new Error(error.message || 'Failed to update document status');
    }

    return data;
  } catch (error) {
    console.error('Error in updateDocumentStatus:', error);
    throw error;
  }
};

/**
 * Find a field value from an object using regex pattern
 * @param {Object} obj - The object to search
 * @param {RegExp} pattern - Regex pattern to match field names
 * @returns {Object|null} { key, value } if found, null otherwise
 */
const findFieldByRegex = (obj, pattern) => {
  if (!obj || typeof obj !== 'object') return null;
  
  const objKeys = Object.keys(obj);
  
  // Find key that matches the regex pattern
  for (const key of objKeys) {
    // Remove extra spaces and normalize the key for matching
    const normalizedKey = key.trim().replace(/\s+/g, '_');
    
    if (pattern.test(normalizedKey) || pattern.test(key)) {
      const value = obj[key];
      if (value !== undefined && value !== null && value !== '') {
        return { key, value };
      }
    }
  }
  
  return null;
};

/**
 * Find a field value from an object using multiple possible field names (fallback)
 * @param {Object} obj - The object to search
 * @param {string[]} possibleNames - Array of possible field names
 * @returns {any} The value if found, null otherwise
 */
const findField = (obj, possibleNames) => {
  if (!obj || typeof obj !== 'object') return null;
  
  // Check exact matches first (case-insensitive)
  const objKeys = Object.keys(obj);
  for (const name of possibleNames) {
    const foundKey = objKeys.find(k => k.toLowerCase() === name.toLowerCase());
    if (foundKey && obj[foundKey] !== undefined && obj[foundKey] !== null && obj[foundKey] !== '') {
      return { key: foundKey, value: obj[foundKey] };
    }
  }
  
  return null;
};

/**
 * Extract and validate product from an object using REGEX patterns
 * 
 * REQUIRED FIELDS: name, price, stock, currency
 * OPTIONAL FIELDS: id, description, category
 * 
 * @param {Object} item - Raw item data
 * @param {number} index - Item index for error messages
 * @returns {Object} { valid: boolean, product?: Object, errors?: string[] }
 */
const extractProduct = (item, index) => {
  const errors = [];
  
  // Log the item keys for debugging
  console.log(`  📝 Item ${index + 1} keys: [${Object.keys(item).join(', ')}]`);
  
  // =========================================================
  // REQUIRED FIELDS
  // =========================================================
  
  // Find NAME using REGEX (REQUIRED)
  const nameResult = findFieldByRegex(item, FIELD_PATTERNS.name);
  if (!nameResult) {
    errors.push(`Item ${index + 1}: Missing REQUIRED field 'name' (accepts: name, product_name, title, item_name)`);
  } else {
    console.log(`    ✓ Name field matched: "${nameResult.key}" = "${nameResult.value}"`);
  }
  
  // Find PRICE using REGEX (REQUIRED)
  const priceResult = findFieldByRegex(item, FIELD_PATTERNS.price);
  if (!priceResult) {
    errors.push(`Item ${index + 1}: Missing REQUIRED field 'price' (accepts: price, unit_price, cost, amount, mrp)`);
  } else {
    console.log(`    ✓ Price field matched: "${priceResult.key}" = "${priceResult.value}"`);
  }
  
  // Find STOCK using REGEX (REQUIRED)
  const stockResult = findFieldByRegex(item, FIELD_PATTERNS.stock);
  if (!stockResult) {
    errors.push(`Item ${index + 1}: Missing REQUIRED field 'stock' (accepts: stock, quantity, qty, inventory, available)`);
  } else {
    console.log(`    ✓ Stock field matched: "${stockResult.key}" = "${stockResult.value}"`);
  }
  
  // Find CURRENCY using REGEX (REQUIRED)
  const currencyResult = findFieldByRegex(item, FIELD_PATTERNS.currency);
  if (!currencyResult) {
    errors.push(`Item ${index + 1}: Missing REQUIRED field 'currency' (accepts: currency, currency_code)`);
  } else {
    console.log(`    ✓ Currency field matched: "${currencyResult.key}" = "${currencyResult.value}"`);
  }
  
  // =========================================================
  // OPTIONAL FIELDS
  // =========================================================
  const idResult = findFieldByRegex(item, FIELD_PATTERNS.id);
  const descResult = findFieldByRegex(item, FIELD_PATTERNS.description);
  const categoryResult = findFieldByRegex(item, FIELD_PATTERNS.category);
  
  if (idResult) console.log(`    ✓ ID field matched: "${idResult.key}" = "${idResult.value}"`);
  if (descResult) console.log(`    ✓ Description field matched: "${descResult.key}"`);
  if (categoryResult) console.log(`    ✓ Category field matched: "${categoryResult.key}" = "${categoryResult.value}"`);
  
  // Return early if required fields are missing
  if (errors.length > 0) {
    return { valid: false, errors };
  }
  
  // =========================================================
  // PARSE AND VALIDATE VALUES
  // =========================================================
  
  // Parse price to number (handles various formats: "100", "$100", "Rs. 100", "100.50")
  let price = priceResult.value;
  if (typeof price === 'string') {
    // Remove currency symbols, commas, spaces
    price = parseFloat(price.replace(/[^0-9.-]/g, ''));
  }
  if (isNaN(price) || price < 0) {
    errors.push(`Item ${index + 1}: Invalid price value '${priceResult.value}' (must be a positive number)`);
    return { valid: false, errors };
  }
  
  // Parse stock to number
  let stock = stockResult.value;
  if (typeof stock === 'string') {
    stock = parseInt(stock.replace(/[^0-9]/g, ''), 10);
  }
  if (isNaN(stock) || stock < 0) {
    errors.push(`Item ${index + 1}: Invalid stock value '${stockResult.value}' (must be a non-negative number)`);
    return { valid: false, errors };
  }
  
  // Validate currency (should be 3 letter code)
  let currency = String(currencyResult.value).toUpperCase().trim();
  if (currency.length < 2 || currency.length > 4) {
    errors.push(`Item ${index + 1}: Invalid currency '${currencyResult.value}' (expected: PKR, USD, EUR, etc.)`);
    return { valid: false, errors };
  }
  
  return {
    valid: true,
    product: {
      external_id: idResult ? String(idResult.value) : null,
      name: String(nameResult.value).trim(),
      price: price,
      stock_quantity: stock,
      currency: currency,
      description: descResult ? String(descResult.value).trim() : null,
      category: categoryResult ? String(categoryResult.value).trim() : null,
      metadata: item // Store original data
    }
  };
};

/**
 * Extract products from JSON data
 * STOPS IMMEDIATELY if any required field is missing
 * 
 * @param {Buffer} fileBuffer - File buffer
 * @returns {Object} { products: Array, errors: Array, valid: boolean }
 */
const extractProductsFromJSON = (fileBuffer) => {
  try {
    const jsonData = JSON.parse(fileBuffer.toString('utf-8'));
    const products = [];
    const errors = [];
    
    let items = [];
    
    // Find the array of items
    if (Array.isArray(jsonData)) {
      items = jsonData;
    } else if (jsonData.products && Array.isArray(jsonData.products)) {
      items = jsonData.products;
    } else if (jsonData.items && Array.isArray(jsonData.items)) {
      items = jsonData.items;
    } else if (jsonData.data && Array.isArray(jsonData.data)) {
      items = jsonData.data;
    } else if (typeof jsonData === 'object') {
      // Single product object
      items = [jsonData];
    }
    
    if (items.length === 0) {
      return {
        valid: false,
        products: [],
        errors: ['No products found in JSON file. Expected an array or object with products/items array.']
      };
    }
    
    console.log(`📦 Found ${items.length} items in JSON file`);
    
    // =========================================================
    // VALIDATE FIRST ITEM TO CHECK REQUIRED FIELDS EXIST
    // If first item is missing fields, STOP immediately
    // =========================================================
    if (items.length > 0) {
      const firstItem = items[0];
      const firstItemKeys = Object.keys(firstItem);
      console.log(`🔍 Checking required fields in first item...`);
      console.log(`   Available fields: [${firstItemKeys.join(', ')}]`);
      
      const missingFields = [];
      
      // Check each required field exists in at least one key
      const hasName = firstItemKeys.some(k => FIELD_PATTERNS.name.test(k));
      const hasPrice = firstItemKeys.some(k => FIELD_PATTERNS.price.test(k));
      const hasStock = firstItemKeys.some(k => FIELD_PATTERNS.stock.test(k));
      const hasCurrency = firstItemKeys.some(k => FIELD_PATTERNS.currency.test(k));
      
      if (!hasName) missingFields.push('name (field must contain: name, title, product, or item)');
      if (!hasPrice) missingFields.push('price (field must contain: price, cost, amount, rate, or mrp)');
      if (!hasStock) missingFields.push('stock (field must contain: stock, quantity, qty, inventory, or available)');
      if (!hasCurrency) missingFields.push('currency (field must contain: currency or curr)');
      
      if (missingFields.length > 0) {
        console.log(`❌ VALIDATION FAILED - Missing required fields`);
        return {
          valid: false,
          products: [],
          errors: [
            `REQUIRED FIELDS MISSING - Cannot process file`,
            `Your data has fields: [${firstItemKeys.join(', ')}]`,
            `Missing: ${missingFields.join('; ')}`,
            `All 4 fields (name, price, stock, currency) are REQUIRED`
          ],
          totalItems: items.length,
          validItems: 0,
          invalidItems: items.length
        };
      }
      
      console.log(`✅ All required fields found`);
    }
    
    // =========================================================
    // EXTRACT EACH PRODUCT
    // =========================================================
    for (let index = 0; index < items.length; index++) {
      const item = items[index];
      const result = extractProduct(item, index);
      
      if (result.valid) {
        products.push(result.product);
      } else {
        // STOP on first error - don't continue processing
        console.log(`❌ Error at item ${index + 1}: ${result.errors.join(', ')}`);
        return {
          valid: false,
          products: [],
          errors: result.errors,
          totalItems: items.length,
          validItems: 0,
          invalidItems: items.length,
          failedAtItem: index + 1
        };
      }
    }
    
    return {
      valid: products.length > 0,
      products,
      errors,
      totalItems: items.length,
      validItems: products.length,
      invalidItems: items.length - products.length
    };
  } catch (error) {
    return {
      valid: false,
      products: [],
      errors: [`Invalid JSON format: ${error.message}`]
    };
  }
};

/**
 * Extract products from CSV data
 * STOPS IMMEDIATELY if any required column is missing
 * 
 * @param {Buffer} fileBuffer - File buffer
 * @returns {Object} { products: Array, errors: Array, valid: boolean }
 */
const extractProductsFromCSV = (fileBuffer) => {
  try {
    const csvText = fileBuffer.toString('utf-8');
    const lines = csvText.split('\n').filter(line => line.trim());
    
    if (lines.length < 2) {
      return {
        valid: false,
        products: [],
        errors: ['CSV file must have a header row and at least one data row']
      };
    }
    
    // Parse CSV line with proper quote handling
    const parseCSVLine = (line) => {
      const result = [];
      let current = '';
      let inQuotes = false;
      
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          result.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      result.push(current.trim());
      return result;
    };
    
    const headers = parseCSVLine(lines[0]);
    console.log(`📋 CSV Headers: [${headers.join(', ')}]`);
    
    // =========================================================
    // VALIDATE HEADERS - STOP IMMEDIATELY IF MISSING
    // Uses CONTAINS logic: "quantity_stock" matches "stock"
    // =========================================================
    const hasNameField = headers.some(h => FIELD_PATTERNS.name.test(h.trim()));
    const hasPriceField = headers.some(h => FIELD_PATTERNS.price.test(h.trim()));
    const hasStockField = headers.some(h => FIELD_PATTERNS.stock.test(h.trim()));
    const hasCurrencyField = headers.some(h => FIELD_PATTERNS.currency.test(h.trim()));
    
    console.log(`📊 Header validation:`);
    console.log(`   Name field: ${hasNameField ? '✅ Found' : '❌ MISSING'}`);
    console.log(`   Price field: ${hasPriceField ? '✅ Found' : '❌ MISSING'}`);
    console.log(`   Stock field: ${hasStockField ? '✅ Found' : '❌ MISSING'}`);
    console.log(`   Currency field: ${hasCurrencyField ? '✅ Found' : '❌ MISSING'}`);
    
    if (!hasNameField || !hasPriceField || !hasStockField || !hasCurrencyField) {
      const missingFields = [];
      if (!hasNameField) missingFields.push('name (column must contain: name, title, product, or item)');
      if (!hasPriceField) missingFields.push('price (column must contain: price, cost, amount, rate, or mrp)');
      if (!hasStockField) missingFields.push('stock (column must contain: stock, quantity, qty, inventory, or available)');
      if (!hasCurrencyField) missingFields.push('currency (column must contain: currency or curr)');
      
      console.log(`❌ VALIDATION FAILED - Cannot process file`);
      
      return {
        valid: false,
        products: [],
        errors: [
          `REQUIRED COLUMNS MISSING - Cannot process file`,
          `Your CSV has columns: [${headers.join(', ')}]`,
          `Missing: ${missingFields.join('; ')}`,
          `All 4 columns (name, price, stock, currency) are REQUIRED`,
          `Tip: Column names are flexible - "quantity_stock" will match "stock", "product_name" will match "name"`
        ],
        totalItems: lines.length - 1,
        validItems: 0,
        invalidItems: lines.length - 1
      };
    }
    
    console.log(`✅ All required columns found - processing ${lines.length - 1} rows...`);
    
    const products = [];
    
    // =========================================================
    // PARSE EACH ROW - STOP ON FIRST ERROR
    // =========================================================
    for (let i = 1; i < lines.length; i++) {
      const values = parseCSVLine(lines[i]);
      
      if (values.length !== headers.length) {
        console.log(`❌ Row ${i + 1}: Column count mismatch`);
        return {
          valid: false,
          products: [],
          errors: [
            `Row ${i + 1}: Column count mismatch (expected ${headers.length}, got ${values.length})`,
            `Cannot process file - please fix and re-upload`
          ],
          totalItems: lines.length - 1,
          validItems: 0,
          invalidItems: lines.length - 1,
          failedAtRow: i + 1
        };
      }
      
      // Create object from row
      const item = {};
      headers.forEach((header, idx) => {
        item[header] = values[idx];
      });
      
      const result = extractProduct(item, i - 1);
      if (result.valid) {
        products.push(result.product);
      } else {
        // STOP on first error - don't continue processing
        console.log(`❌ Error at row ${i + 1}: ${result.errors.join(', ')}`);
        return {
          valid: false,
          products: [],
          errors: [
            ...result.errors,
            `Cannot process file - please fix row ${i + 1} and re-upload`
          ],
          totalItems: lines.length - 1,
          validItems: 0,
          invalidItems: lines.length - 1,
          failedAtRow: i + 1
        };
      }
    }
    
    return {
      valid: products.length > 0,
      products,
      errors: [],
      totalItems: lines.length - 1,
      validItems: products.length,
      invalidItems: 0
    };
  } catch (error) {
    return {
      valid: false,
      products: [],
      errors: [`Error parsing CSV: ${error.message}`]
    };
  }
};

/**
 * Save extracted products to database
 * @param {string} userUuid - User identifier
 * @param {Array} products - Array of validated products
 * @returns {Object} { success: boolean, savedCount: number, errors: Array }
 */
const saveProductsToDatabase = async (userUuid, products) => {
  const errors = [];
  let savedCount = 0;
  const savedProducts = [];
  
  for (const product of products) {
    try {
      // Check if product with same name already exists for this user
      const { data: existing } = await supabase
        .from('products')
        .select('id')
        .eq('user_uuid', userUuid)
        .ilike('name', product.name)
        .single();
      
      if (existing) {
        // Update existing product
        const { data, error } = await supabase
          .from('products')
          .update({
            price: product.price,
            stock_quantity: product.stock_quantity,
            description: product.description,
            metadata: product.metadata,
            updated_at: new Date().toISOString()
          })
          .eq('id', existing.id)
          .select()
          .single();
        
        if (error) {
          errors.push(`Failed to update "${product.name}": ${error.message}`);
        } else {
          savedCount++;
          savedProducts.push({ ...data, action: 'updated' });
          console.log(`📝 Updated product: ${product.name}`);
        }
      } else {
        // Insert new product
        const { data, error } = await supabase
          .from('products')
          .insert([{
            user_uuid: userUuid,
            name: product.name,
            price: product.price,
            stock_quantity: product.stock_quantity,
            description: product.description,
            metadata: product.metadata
          }])
          .select()
          .single();
        
        if (error) {
          errors.push(`Failed to save "${product.name}": ${error.message}`);
        } else {
          savedCount++;
          savedProducts.push({ ...data, action: 'created' });
          console.log(`✅ Created product: ${product.name}`);
        }
      }
    } catch (err) {
      errors.push(`Error processing "${product.name}": ${err.message}`);
    }
  }
  
  return {
    success: savedCount > 0,
    savedCount,
    savedProducts,
    errors
  };
};

/**
 * Process product file (JSON or CSV) and save to database
 * @param {Buffer} fileBuffer - File buffer
 * @param {string} fileType - File type (json or csv)
 * @param {string} userUuid - User identifier
 * @returns {Object} Processing result
 */
const processProductFile = async (fileBuffer, fileType, userUuid) => {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`📦 PRODUCT FILE PROCESSING`);
  console.log(`${'='.repeat(60)}`);
  console.log(`📁 File type: ${fileType}`);
  console.log(`👤 User: ${userUuid}`);
  
  let extractionResult;
  
  // Extract products based on file type
  if (fileType.toLowerCase() === 'json') {
    extractionResult = extractProductsFromJSON(fileBuffer);
  } else if (fileType.toLowerCase() === 'csv') {
    extractionResult = extractProductsFromCSV(fileBuffer);
  } else {
    return {
      success: false,
      message: `File type '${fileType}' is not supported for product import. Use JSON or CSV.`,
      errors: [`Unsupported file type: ${fileType}`]
    };
  }
  
  console.log(`📊 Extraction result: ${extractionResult.validItems}/${extractionResult.totalItems} valid products`);
  
  // Check if extraction was successful
  if (!extractionResult.valid) {
    console.log(`❌ Extraction failed:`, extractionResult.errors);
    return {
      success: false,
      message: 'Failed to extract products from file',
      errors: extractionResult.errors,
      totalItems: extractionResult.totalItems || 0,
      validItems: 0
    };
  }
  
  // Save products to database
  console.log(`💾 Saving ${extractionResult.products.length} products to database...`);
  const saveResult = await saveProductsToDatabase(userUuid, extractionResult.products);
  
  console.log(`✅ Saved ${saveResult.savedCount} products`);
  if (saveResult.errors.length > 0) {
    console.log(`⚠️ Save errors:`, saveResult.errors);
  }
  
  return {
    success: saveResult.savedCount > 0,
    message: `Successfully imported ${saveResult.savedCount} products`,
    totalItems: extractionResult.totalItems,
    validItems: extractionResult.validItems,
    savedCount: saveResult.savedCount,
    savedProducts: saveResult.savedProducts,
    extractionErrors: extractionResult.errors,
    saveErrors: saveResult.errors
  };
};

module.exports = {
  processFile,
  saveDocument,
  updateDocumentStatus,
  extractTextFromPDF,
  extractTextFromDOCX,
  extractTextFromTXT,
  extractTextFromCSV,
  extractTextFromJSON,
  cleanText,
  chunkText,
  // Product extraction functions
  extractProductsFromJSON,
  extractProductsFromCSV,
  processProductFile,
  saveProductsToDatabase,
  // Regex patterns for field detection
  FIELD_PATTERNS,
  REQUIRED_PRODUCT_FIELDS,
  findFieldByRegex
};
