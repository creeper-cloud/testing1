import fs from 'fs';
import path from 'path';

function walkSync(dir, filelist = []) {
  fs.readdirSync(dir).forEach(file => {
    const filePath = path.join(dir, file);
    if (!fs.statSync(filePath).isDirectory()) {
      if (filePath.endsWith('.tsx') && !filePath.includes('node_modules') && !filePath.includes('.next')) {
        filelist.push(filePath);
      }
    } else {
      if (!file.includes('node_modules') && !file.includes('.next')) {
        filelist = walkSync(filePath, filelist);
      }
    }
  });
  return filelist;
}

const directory = 'c:/Users/Lmmao/Desktop/New folder/components';
const appDirectory = 'c:/Users/Lmmao/Desktop/New folder/app';

const files = [...walkSync(directory), ...walkSync(appDirectory)];
let changedCount = 0;

for (const filePath of files) {
  let content = fs.readFileSync(filePath, 'utf-8');

  // Skip if we shouldn't touch it
  if (!content.includes('PKR') || filePath.includes('settings-provider.tsx') || filePath.includes('settings.tsx')) {
    continue;
  }

  // 1. Add import if missing
  if (!content.includes('useSettings')) {
    const importStatement = `import { useSettings } from "@/components/settings-provider"\n`;
    
    // Find the end of the last import
    let importMatch;
    const importRegex = /^import\s+.*from\s+['"].*['"](;|\n)/gm;
    let lastImportEnd = 0;
    while ((importMatch = importRegex.exec(content)) !== null) {
      lastImportEnd = importMatch.index + importMatch[0].length;
    }

    if (lastImportEnd > 0) {
      content = content.slice(0, lastImportEnd) + importStatement + content.slice(lastImportEnd);
    } else {
      content = importStatement + content;
    }
  }

  // 2. Inject `const { formatCurrency } = useSettings()` inside exported functions
  const funcRegex = /export\s+(?:default\s+)?function\s+([A-Z][a-zA-Z0-9_]*)\s*\([^)]*\)\s*\{/g;
  let modifications = [];
  let match;
  while ((match = funcRegex.exec(content)) !== null) {
      modifications.push({
          index: match.index + match[0].length, // right after the opening brace
          name: match[1]
      });
  }

  for (let i = modifications.length - 1; i >= 0; i--) {
      const mod = modifications[i];
      const sliceCheck = content.slice(mod.index, mod.index + 200);
      if (!sliceCheck.includes('useSettings')) {
          content = content.slice(0, mod.index) + `\n  const { formatCurrency } = useSettings();\n` + content.slice(mod.index);
      }
  }

  // 3. Replace patterns
  // Replace `PKR ${var.toLocaleString()}` inside template literals
  content = content.replace(/PKR\s*\$\{([^}]+?)\.toLocaleString\(\)\}/g, '${formatCurrency($1)}');
  
  // Replace `PKR {var.toLocaleString()}` in JSX
  content = content.replace(/PKR\s*\{([^}]+?)\.toLocaleString\(\)\}/g, '{formatCurrency($1)}');

  // Replace manual strings like: "Sales (PKR)" -> "Sales (Currency)" or similar? Let's just do the actual currency replacements first.
  content = content.replace(/PKR\s*\{Number([^}]+?)\.toLocaleString\(\)\}/g, '{formatCurrency(Number$1)}');

  fs.writeFileSync(filePath, content);
  console.log('Processed', filePath);
  changedCount++;
}

console.log(`Done. Changed ${changedCount} files.`);
