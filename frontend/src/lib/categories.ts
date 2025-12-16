/**
 * Recursive Data Structure for Product Categories
 * Q10b: Product categories with tree structure
 */

export interface Category {
  name: string
  children: Category[]
}

/**
 * printCategoryNames - Recursively prints all category names
 * 
 * Base Case: Category has no children (children.length === 0)
 * Recursive Case: Print current name, then recurse on each child
 * 
 * @param category - The category to print
 * @param depth - Current depth for indentation (default: 0)
 */
export function printCategoryNames(category: Category, depth: number = 0): void {
  const indent = '  '.repeat(depth)
  console.log(`${indent}- ${category.name}`)

  // Base case: no children
  if (!category.children || category.children.length === 0) {
    return
  }

  // Recursive case: print each child
  for (const child of category.children) {
    printCategoryNames(child, depth + 1)
  }
}

/**
 * getAllCategoryNames - Returns flat array of all category names
 * Uses recursion to traverse the tree
 * 
 * @param category - Root category
 * @returns Array of all category names in the tree
 */
export function getAllCategoryNames(category: Category): string[] {
  // Start with current category name
  const names: string[] = [category.name]

  // Base case: no children
  if (!category.children || category.children.length === 0) {
    return names
  }

  // Recursive case: add all names from children
  for (const child of category.children) {
    names.push(...getAllCategoryNames(child))
  }

  return names
}

/**
 * countCategories - Recursively counts total number of categories
 * 
 * @param category - Root category
 * @returns Total count of categories including root
 */
export function countCategories(category: Category): number {
  // Start with 1 for current category
  let count = 1

  // Base case: no children
  if (!category.children || category.children.length === 0) {
    return count
  }

  // Recursive case: add counts from all children
  for (const child of category.children) {
    count += countCategories(child)
  }

  return count
}

/**
 * findCategory - Recursively searches for a category by name
 * 
 * @param root - Root category to search from
 * @param name - Name to search for
 * @returns Found category or undefined
 */
export function findCategory(root: Category, name: string): Category | undefined {
  // Check current category
  if (root.name === name) {
    return root
  }

  // Base case: no children
  if (!root.children || root.children.length === 0) {
    return undefined
  }

  // Recursive case: search in children
  for (const child of root.children) {
    const found = findCategory(child, name)
    if (found) {
      return found
    }
  }

  return undefined
}

/**
 * getMaxDepth - Recursively calculates maximum depth of category tree
 * 
 * @param category - Root category
 * @returns Maximum depth (root = 1)
 */
export function getMaxDepth(category: Category): number {
  // Base case: no children
  if (!category.children || category.children.length === 0) {
    return 1
  }

  // Recursive case: find max depth among children
  let maxChildDepth = 0
  for (const child of category.children) {
    const childDepth = getMaxDepth(child)
    if (childDepth > maxChildDepth) {
      maxChildDepth = childDepth
    }
  }

  return 1 + maxChildDepth
}

/**
 * getCategoryPath - Returns path from root to target category
 * 
 * @param root - Root category
 * @param targetName - Name of target category
 * @returns Array of category names representing path, or empty array if not found
 */
export function getCategoryPath(root: Category, targetName: string): string[] {
  // Check if current is target
  if (root.name === targetName) {
    return [root.name]
  }

  // Base case: no children
  if (!root.children || root.children.length === 0) {
    return []
  }

  // Recursive case: search in children
  for (const child of root.children) {
    const path = getCategoryPath(child, targetName)
    if (path.length > 0) {
      return [root.name, ...path]
    }
  }

  return []
}

// Sample category tree for testing
export const sampleCategoryTree: Category = {
  name: 'Electronics',
  children: [
    {
      name: 'Mobiles',
      children: [
        { name: 'Samsung', children: [] },
        { name: 'iPhone', children: [] },
        { name: 'Xiaomi', children: [] }
      ]
    },
    {
      name: 'Laptops',
      children: [
        { name: 'Dell', children: [] },
        { name: 'HP', children: [] },
        { name: 'MacBook', children: [] }
      ]
    },
    {
      name: 'Accessories',
      children: [
        { name: 'Chargers', children: [] },
        { name: 'Cases', children: [] }
      ]
    }
  ]
}

// Demo function to test category functionality
export function demoCategories(): void {
  console.log('=== Categories Demo (Q10b) ===\n')
  
  // Print entire tree
  console.log('Category Tree (printCategoryNames):')
  printCategoryNames(sampleCategoryTree)
  
  // Get all names
  console.log('\nAll Category Names (getAllCategoryNames):')
  const allNames = getAllCategoryNames(sampleCategoryTree)
  console.log(allNames.join(', '))
  
  // Count categories
  console.log('\nTotal Categories (countCategories):')
  console.log(`Count: ${countCategories(sampleCategoryTree)}`)
  
  // Find a category
  console.log('\nFind "MacBook" (findCategory):')
  const found = findCategory(sampleCategoryTree, 'MacBook')
  console.log(`Found: ${found ? found.name : 'Not found'}`)
  
  // Get max depth
  console.log('\nMax Depth (getMaxDepth):')
  console.log(`Depth: ${getMaxDepth(sampleCategoryTree)}`)
  
  // Get path to category
  console.log('\nPath to "MacBook" (getCategoryPath):')
  const path = getCategoryPath(sampleCategoryTree, 'MacBook')
  console.log(`Path: ${path.join(' > ')}`)
  
  console.log('\n=== End Categories Demo ===')
}
