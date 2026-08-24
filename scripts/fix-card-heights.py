import re, pathlib

files = [
    'src/components/home/BestSellers.tsx',
    'src/components/home/FeaturedCollection.tsx',
    'src/app/shop/ShopClient.tsx',
    'src/app/shop/[category]/ProductGrid.tsx',
    'src/app/gifts/page.tsx',
    'src/app/product/[slug]/ProductDetail.tsx',
]

for f in files:
    p = pathlib.Path(f)
    c = p.read_text(encoding='utf-8')
    # Find <motion.div ... > that wraps a <Link ... product-card
    # Add className="h-full" if not present
    # Pattern: motion.div with transition={...} followed by > then <Link ... product-card
    pattern = r'(<motion\.div[^>]*?transition=\{[^}]+\})\s*\n(\s*)>(?=\s*\n\s*<Link[^>]*product-card)'
    
    def replacer(m):
        tag = m.group(1)
        indent = m.group(2)
        # Check if className already exists in the tag
        if 'className=' in tag:
            return tag + '\n' + indent + '>'
        else:
            return tag + '\n' + indent + 'className="h-full"\n' + indent + '>'
    
    new_c = re.sub(pattern, replacer, c)
    if new_c != c:
        p.write_text(new_c, encoding='utf-8')
        print(f'Patched: {f}')
    else:
        print(f'No match: {f}')
