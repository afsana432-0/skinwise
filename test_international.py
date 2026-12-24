import unittest
from unittest.mock import patch
import international as checks


def item(brand, name):
    return dict(brand=brand,name=name)


class ScreeningTests(unittest.TestCase):
    def test_product_specific_cases(self):
        for brand,name,reason in [
            ('TRESemmé','Keratin Smooth Shampoo 340ml','castillo'),
            ('TRESemmé','Keratin Smooth Conditioner',None),
            ('TRESemmé','Smooth and Shine Shampoo',None),
            ('Maybelline','Great Lash Waterproof Mascara','hicks'),
            ('Maybelline','Great Lash Washable Mascara',None),
            ('Maybelline','Sky High Waterproof Mascara',None),
            ('Staze','All Eyes On You Waterproof Mascara',None),
        ]:
            self.assertEqual(checks.named_case(item(brand,name)),reason, name)

    def test_lots(self):
        self.assertEqual(len(checks.LOTS),27)
        self.assertEqual(sum(len(x['lots']) for x in checks.LOTS.values()),320)
        for name,reason in [
            ('Dry Shampoo Fresh Coconut','variant'),
            ('Dry Shampoo Volume and Fullness 079400665270 01020KK69','lot'),
            ('Dry Shampoo Volume and Fullness 079400665270 99999KK99',None),
            ('Dry Shampoo Original',None),
            ('Fresh Coconut Moisturising Shampoo for Dry Hair',None),
        ]:
            self.assertEqual(checks.recall_signal(item('Dove',name)),reason,name)

    def test_us_excerpt(self):
        template='<a class="jdlink" href="/judgement/us/abc"><p class="text-snippet">{}</p>'
        self.assertFalse(checks.parse_us(template.format('Corporate trademark complaint')))
        self.assertTrue(checks.parse_us(template.format('Plaintiff purchased Acme Shine Shampoo')))
        with self.assertRaises(ValueError):
            checks.parse_us('Access denied')

    @patch('international.us_cases',return_value=())
    @patch('international.fda',return_value=[('oribe','oribe serene scalp densifying shampoo 8 5 oz and 33 8 oz')])
    def test_fda_notice(self,*args):
        self.assertEqual(checks.live(item('Oribe','Serene Scalp Densifying Shampoo 250 ml'))[0],'notice')
        self.assertIsNone(checks.live(item('Oribe','Serene Scalp Balancing Shampoo'))[0])

    @patch('international.us_cases',return_value=None)
    @patch('international.fda',return_value=None)
    def test_unavailable_sources(self,*args):
        products=[item('TRESemme','Keratin Smooth Shampoo'),item('WishCare','Tinted Lip Balm')]
        with patch('complaints.lookup',return_value=()):
            blocked,other=checks.screen(products)
            self.assertEqual(blocked['status'],'hidden')
            self.assertEqual(other,dict(status='show',reason=None,us=False,fda=False))
        with patch('complaints.lookup',side_effect=OSError):
            self.assertEqual(checks.screen(products)[1]['status'],'unknown')
