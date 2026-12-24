import unittest
from unittest.mock import patch

from complaints import check, parse


class ScreeningTests(unittest.TestCase):
    def test_new_consumer_case(self):
        snippet = ('<a class="jdlink" href="/judgement/in/123abc">'
                   '<div class="jd-title h5">A consumer v. Seller</div></a>'
                   '<p class="text-snippet mt-3">Bought <em>Example</em> Berry Mascara.</p>'
                   '<span class="jd-court">District Consumer Disputes Redressal Commission</span>')
        cases = parse(snippet)
        with patch('complaints.lookup',return_value=cases):
            self.assertEqual(check(dict(brand='Example',name='Berry Mascara')), 'hidden')
            self.assertEqual(check(dict(brand='Example',name='Berry Serum')), 'show')
            self.assertEqual(check(dict(brand='Example',name='Apple Mascara')), 'show')
        self.assertEqual(parse(snippet.replace('District Consumer Disputes Redressal Commission',
                                               'Delhi High Court')), ())

    def test_unspecified_variant_remains_eligible(self):
        cases = (('69a1c98f46c7463bc6fe8c67','the derma co sunscreen'),
                 ('secondary','the derma co consumer disputes redressal commission'))
        with patch('complaints.lookup',return_value=cases):
            for name in ['Sunscreen','SPF 50 Sunscreen','Aqua Gel SPF 50 Sunscreen','SPF 30 Lip Balm']:
                self.assertEqual(check(dict(brand='The Derma Co',name=name)), 'show')

    def test_shared_words_and_spf(self):
        cases=(('123','customer purchased Example Berry Glow Sunscreen SPF 50'),)
        with patch('complaints.lookup',return_value=cases):
            for name in ['Berry Fresh Sunscreen SPF 50','Berry Glow Sunscreen SPF 30','Berry Glow Sunscreen',
                         'Sunscreen','SPF 50 Sunscreen','Glow Sunscreen SPF 50']:
                self.assertEqual(check(dict(brand='Example',name=name)),'show')
            self.assertEqual(check(dict(brand='Example',name='Berry Glow Sunscreen SPF50 100ml')),'hidden')

    def test_same_brand_other_sunscreens(self):
        with patch('complaints.lookup',return_value=()):
            for brand,name in [('WishCare','Niacinamide Aqua Sunscreen'),
                               ('WishCare','Oil Balance Tinted Sunscreen'),
                               ('Mamaearth','Ultra Light Aqua Sunscreen'),
                               ('Mamaearth','Ultra Light Indian Sunscreen SPF 30'),
                               ('Another','Ultra Light Indian Sunscreen')]:
                self.assertEqual(check(dict(brand=brand,name=name)),'show')
            for brand,name in [('Mamaearth','Ultra-Light Indian Sunscreen SPF 50 PA+++ 80 ml'),
                               ('WishCare','Niacinamide Oil Balance Sunscreen SPF50+ 50g')]:
                self.assertEqual(check(dict(brand=brand,name=name)),'hidden')

    def test_unavailable(self):
        for text in ('','Just a moment','<a class="jdlink"'):
            with self.assertRaises(ValueError):
                parse(text)
        with patch('complaints.lookup',side_effect=TimeoutError):
            self.assertEqual(check(dict(brand='Example',name='Berry Mascara')),'unknown')

    def test_previous_cases(self):
        with patch('complaints.lookup',return_value=()):
            for name in ('Mamaearth Ultra-Light Indian Sunscreen','Wish Care Oil Balance Sunscreen'):
                self.assertEqual(check(dict(brand=name.split()[0],name=name)),'hidden')
            self.assertEqual(check(dict(brand='The Derma Co',name='Hyaluronic Acid Serum')),'show')
            self.assertEqual(check(dict(brand='Mamaearth',name='Tea Tree Face Wash')),'show')


if __name__ == '__main__':
    unittest.main()
