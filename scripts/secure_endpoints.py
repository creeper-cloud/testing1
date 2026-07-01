import os
import re

endpoints_to_secure_mutation = {
    "products.ts": ["createProduct", "updateProduct", "deleteProduct", "updateProductStock", "setProductStock", "updateProductPrices", "bulkUpdateProductStock"],
    "receipts.ts": ["createReceipt", "updateReceiptStatus", "deleteReceipt"],
    "categories.ts": ["createCategory", "updateCategory", "deleteCategory"],
    "shopkeepers.ts": ["upsertShopkeeper", "deleteShopkeeper", "addPaymentEntry", "updateShopkeeperBalance"],
    "returns.ts": ["createReturn", "updateReturnStatus", "deleteReturn"],
    "deals.ts": ["createDeal", "updateDeal", "deleteDeal"],
    "users.ts": ["createUser", "updateUserProfile", "updateUserRole", "changePassword", "deleteUser"],
}

endpoints_to_secure_query = {
    "receipts.ts": ["getReceipts", "getReceiptsWithItems", "getReceiptById", "getReceiptsByUser", "getReceiptStats", "getReceiptsByDateRange", "getDailySalesSummary", "getReceiptCount"],
    "shopkeepers.ts": ["getShopkeepers", "getShopkeeperById", "getPaymentHistory"],
    "returns.ts": ["getReturns", "getReturnById", "getAllReturnsWithItems"],
    "metrics.ts": ["getDashboardMetrics"],
    "users.ts": ["getUsers", "getUserById"],
}

base_dir = r"c:/Users/Lmmao/Desktop/New folder/convex"

for folder in ["mutations", "queries"]:
    folder_path = os.path.join(base_dir, folder)
    if not os.path.exists(folder_path): continue
    
    for filename in os.listdir(folder_path):
        if not filename.endswith(".ts"): continue
        if filename == "auth.ts": continue
        
        filepath = os.path.join(folder_path, filename)
        with open(filepath, "r", encoding="utf-8") as f:
            content = f.read()
            
        original_content = content
        
        # Determine if we need to add the import
        needs_import = False
        mutations = endpoints_to_secure_mutation.get(filename, [])
        queries = endpoints_to_secure_query.get(filename, [])
        
        if mutations or queries:
            needs_import = True
            
        if needs_import and 'import { secureMutation, secureQuery } from "../serverAuth";' not in content:
            # Find the first import block and append after it
            content = re.sub(r'(import .*?from .*?;)', r'\1\nimport { secureMutation, secureQuery } from "../serverAuth";', content, count=1)
            
        for m in mutations:
            content = re.sub(rf'({m}\s*=\s*)mutation\s*\(', r'\1secureMutation(', content)
            
        for q in queries:
            content = re.sub(rf'({q}\s*=\s*)query\s*\(', r'\1secureQuery(', content)
            
        if content != original_content:
            with open(filepath, "w", encoding="utf-8") as f:
                f.write(content)
            print(f"Updated {folder}/{filename}")
