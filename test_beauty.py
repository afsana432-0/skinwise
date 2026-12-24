import json
import unittest
from app import formula
from beauty import search, details

class BeautyTests(unittest.TestCase):
    def test_ingredients(self):
        self.assertTrue(formula('Aqua * Betaine * Panthenol * Oil * Water * Salt * Glycine * Glycerin'))
        self.assertFalse(formula('Key ingredients: Water, Tea Tree Oil'))

    def test_stores(self):
        for store, url in [('Purplle','https://www.purplle.com/plum-shampoo'),
                           ('Nykaa','https://www.nykaa.com/plum-shampoo/p/123')]:
            obj={'@type':'Product','name':'Plum Shampoo','url':url,
                 'offers':{'priceCurrency':'INR','price':'179'}}
            def page():
                return '<script type="application/ld+json">'+json.dumps(obj)+'</script>'
            rows=search(store,'shampoo',lambda _:page())
            self.assertEqual(rows[0]['price'],179)
            obj['ingredients']='Aqua, Betaine, Panthenol, Oil, Water, Salt, Glycine, Glycerin'
            details(rows[0],page(),formula)
            self.assertTrue(rows[0]['inci'])
            obj['url']='https://example.com/not-a-product'
            self.assertFalse(search(store,'shampoo',lambda _:page()))
