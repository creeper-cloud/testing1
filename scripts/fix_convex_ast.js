const fs = require('fs');
const path = require('path');

function processDir(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      processDir(fullPath);
    } else if (fullPath.endsWith('.ts')) {
      let content = fs.readFileSync(fullPath, 'utf8');
      
      // Ensure import exists
      if (!content.includes('from "convex/values"') && !content.includes("from 'convex/values'")) {
         content = 'import { v } from "convex/values";\n' + content;
      }
      
      // Replace args: { with args: { token: v.optional(v.any()),
      content = content.replace(/args:\s*\{/g, 'args: { token: v.optional(v.any()),');
      
      // Cleanup any accidental duplicates we might have made from previous replace attempts
      content = content.replace(/token:\s*v\.optional\(v\.any\(\)\),\s*token:\s*v\.optional\(v\.any\(\)\),/g, 'token: v.optional(v.any()),');
      content = content.replace(/token:\s*v\.optional\(v\.string\(\)\),\s*token:\s*v\.optional\(v\.any\(\)\),/g, 'token: v.optional(v.any()),');
      content = content.replace(/token:\s*v\.optional\(v\.any\(\)\),\s*token:\s*v\.optional\(v\.string\(\)\),/g, 'token: v.optional(v.any()),');

      fs.writeFileSync(fullPath, content);
    }
  }
}

console.log("Fixing queries...");
processDir(path.join(__dirname, '../convex/queries'));
console.log("Fixing mutations...");
processDir(path.join(__dirname, '../convex/mutations'));
console.log("Done.");
