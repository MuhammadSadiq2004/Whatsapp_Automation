/**
 * Recursive Data Structure for Product Categories (Q10b)
 */

/**
 * printCategoryNames - Recursively prints all category names
 * 
 * Base Case: Category has no children
 * Recursive Case: Print current name, then recurse on each child
 */
function printCategoryNames(category, depth = 0) {
  const indent = '  '.repeat(depth);
  console.log(`${indent}- ${category.name}`);

  // Base case: no children
  if (!category.children || category.children.length === 0) {
    return;
  }

  // Recursive case: print each child
  for (const child of category.children) {
    printCategoryNames(child, depth + 1);
  }
}

/**
 * getAllCategoryNames - Returns flat array of all category names
 */
function getAllCategoryNames(category) {
  const names = [category.name];

  if (!category.children || category.children.length === 0) {
    return names;
  }

  for (const child of category.children) {
    names.push(...getAllCategoryNames(child));
  }

  return names;
}

/**
 * countCategories - Recursively counts total number of categories
 */
function countCategories(category) {
  let count = 1;

  if (!category.children || category.children.length === 0) {
    return count;
  }

  for (const child of category.children) {
    count += countCategories(child);
  }

  return count;
}

/**
 * findCategory - Recursively searches for a category by name
 */
function findCategory(root, name) {
  if (root.name === name) {
    return root;
  }

  if (!root.children || root.children.length === 0) {
    return null;
  }

  for (const child of root.children) {
    const found = findCategory(child, name);
    if (found) {
      return found;
    }
  }

  return null;
}

/**
 * getMaxDepth - Recursively calculates maximum depth
 */
function getMaxDepth(category) {
  if (!category.children || category.children.length === 0) {
    return 1;
  }

  let maxChildDepth = 0;
  for (const child of category.children) {
    const childDepth = getMaxDepth(child);
    if (childDepth > maxChildDepth) {
      maxChildDepth = childDepth;
    }
  }

  return 1 + maxChildDepth;
}

/**
 * getCategoryPath - Returns path from root to target category
 */
function getCategoryPath(root, targetName) {
  if (root.name === targetName) {
    return [root.name];
  }

  if (!root.children || root.children.length === 0) {
    return [];
  }

  for (const child of root.children) {
    const path = getCategoryPath(child, targetName);
    if (path.length > 0) {
      return [root.name, ...path];
    }
  }

  return [];
}

// Sample category tree
const sampleCategoryTree = {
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
};

// Demo function
function demoCategories() {
  console.log('=== Categories Demo (Q10b) ===\n');
  
  console.log('Category Tree:');
  printCategoryNames(sampleCategoryTree);
  
  console.log('\nAll Category Names:');
  console.log(getAllCategoryNames(sampleCategoryTree).join(', '));
  
  console.log('\nTotal Categories:', countCategories(sampleCategoryTree));
  
  console.log('\nFind "MacBook":', findCategory(sampleCategoryTree, 'MacBook')?.name || 'Not found');
  
  console.log('Max Depth:', getMaxDepth(sampleCategoryTree));
  
  console.log('Path to "MacBook":', getCategoryPath(sampleCategoryTree, 'MacBook').join(' > '));
  
  console.log('\n=== End Categories Demo ===');
}

module.exports = {
  printCategoryNames,
  getAllCategoryNames,
  countCategories,
  findCategory,
  getMaxDepth,
  getCategoryPath,
  sampleCategoryTree,
  demoCategories
};
