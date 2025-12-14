const fs = require('fs').promises;
const path = require('path');
const pdf = require('pdf-parse');
const mammoth = require('mammoth');
const supabase = require('../config/supabase');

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
  chunkText
};
