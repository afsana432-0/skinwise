import json
from pathlib import Path
import unittest
from unittest.mock import patch
import complaints
import beauty

class BrandTests(unittest.TestCase):
    def test_wishcare_listing_variants(self):
        with patch('complaints.lookup',return_value=(('6998e3d960cb4f502f3bcefc','wishcare oil balance sunscreen'),)):
            for name in ['WishCare Niacinamide Oil Balance Fluid Sunscreen SPF50 PA++++ | Sunscreen | 50ml',
                         'WishCare Set of SPF50 Ceramide Tinted Lip Balm 5g & SPF50 Oil Balance Fluid Sunscreen 30g']:
                self.assertEqual(complaints.check(dict(name=name,brand='WishCare')),'hidden')
            for name in ['WishCare Tinted Lip Balm SPF50','WishCare Daily Fluid Tinted Sunscreen SPF50',
                         'WishCare SPF50 Sunscreen Body Lotion','WishCare Oil Balance Fluid Sunscreen SPF30']:
                self.assertEqual(complaints.check(dict(name=name,brand='WishCare')),'show')

    def test_no_brand_wide_exclusions(self):
        rows=[]
        for file in ('products.json','shampoos.json','extra.json'):
            rows.extend(json.loads((Path(__file__).parent/'web'/file).read_text(encoding='utf8')))
        for p in rows:
            brand,name=complaints.identity(p)
            with self.subTest(product=name), patch('complaints.lookup',return_value=(
                    ('secondary',brand+' consumer disputes commission'),
                    ('123',brand+' unrelated product complaint'))):
                self.assertEqual(complaints.check(p),'show')

    def test_brand_shelf(self):
        for brand in ('WishCare','Minimalist','Plum'):
            routes=[]
            beauty.search('Purplle',brand,lambda url:routes.append(url) or '')
            self.assertIn('https://www.purplle.com/brand/'+brand.lower(),routes)

if __name__=='__main__':
    unittest.main()
