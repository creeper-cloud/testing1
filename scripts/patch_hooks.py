import os
import re

frontend_files = [
    "components/pages/products.tsx",
    "components/pages/deals.tsx",
    "components/modals/product-detail-modal.tsx",
    "components/auth/auth-provider.tsx"
]

base_dir = "c:/Users/Lmmao/Desktop/New folder"

for filepath in frontend_files:
    full_path = os.path.join(base_dir, filepath)
    if not os.path.exists(full_path): continue
    
    with open(full_path, "r", encoding="utf-8") as f:
        content = f.read()
        
    original = content
    
    hook_import = 'import { useSecureMutation, useSecureQuery } from "@/hooks/use-secure-api";\n'
    if 'useSecure' not in content:
        content = re.sub(r'(import.*?from.*?;\n)', r'\1' + hook_import, content, count=1)
        
    # Replace specifically secured hooks
    content = re.sub(r'useMutation\(\s*api\.mutations\.productEditHistory\.logProductEdits\s*\)', r'useSecureMutation(api.mutations.productEditHistory.logProductEdits)', content)
    content = re.sub(r'useMutation\(\s*api\.mutations\.deals\.createDeal\s*\)', r'useSecureMutation(api.mutations.deals.createDeal)', content)
    content = re.sub(r'useMutation\(\s*api\.mutations\.deals\.updateDeal\s*\)', r'useSecureMutation(api.mutations.deals.updateDeal)', content)
    content = re.sub(r'useMutation\(\s*api\.mutations\.deals\.deleteDeal\s*\)', r'useSecureMutation(api.mutations.deals.deleteDeal)', content)
    content = re.sub(r'useQuery\(\s*api\.queries\.productEditHistory\.getProductEditHistory', r'useSecureQuery(api.queries.productEditHistory.getProductEditHistory', content)
    content = re.sub(r'useQuery\(\s*api\.queries\.users\.getUserById', r'useSecureQuery(api.queries.users.getUserById', content)
    
    if content != original:
        with open(full_path, "w", encoding="utf-8") as f:
            f.write(content)
        print("Updated " + filepath)
