# Skinwise India

Extract the ZIP. Install [Python 3.10 or newer](https://www.python.org/downloads/) if needed. No packages, accounts, paid services or API keys are required.

- On Windows double-click Start.bat or run `py -3 app.py --open` in this folder.
- On macOS or Linux run `python3 app.py --open` in this folder.

If the browser doesn't open, visit http://localhost:3000 while the server runs. Keep the terminal open and press Ctrl+C to stop. If port 3000 is busy, set the PORT environment variable before starting. The server listens locally by default.

## Availability and privacy

The bundled collection includes 39 starter skincare and cosmetics listings, 5 additional lip balms and 15 shampoos from Myntra with saved prices, images and ingredient text. Paste a Myntra product link or numeric ID into the search bar to check that exact listing. Use search or a category to request new marketplace listings, or open a catalogue item and check its price. Queries go to Amazon India, Flipkart, Myntra and Nykaa. Purplle uses public brand and category pages. Live product images load from retailer image hosts. Profiles and pasted ingredient labels stay in your browser. The saved list is stored in your browser, and saved products go through the same online checks as search results. Clearing site data removes the profile and favourites.

Internet access is required for prices. Public search pages can be incomplete, change structure, rate-limit or refuse requests. Amazon India and Nykaa did not return usable results during testing. Use the store links if needed. No login or challenge bypass is attempted. Retailer pages may be cached upstream. The app caches requests in 15-minute intervals and shows saved prices separately. Check size, seller, variant, availability and shipping before buying. Listings from different stores are separate products and are not assumed to have identical formulas.

## Consumer complaint screening

An internet connection is required to display product cards, including saved and bundled products. The manual ingredient checker still works offline. Skinwise sends the product name and brand to its local Python server. It searches [CaseMine India](https://www.casemine.com/search/in/) with the brand and product type or identifying words. If CaseMine is unavailable the app checks CourtKutchehry public judgment summaries and labels the limited coverage. Many of these only show case titles and court details. They may omit product names entirely. Successful queries are cached in 15-minute intervals. Products stay hidden while checks run. Retry failed checks using the button above the results.

The app looks at the first public results page and reads Indian consumer commission case titles and excerpts. The filter looks for the brand and specific product name together. A brand, category or partial name alone does not exclude a listing. Package size differences are ignored. If the lookup fails, the listing stays hidden until the check succeeds. Consumer filings can include seller or service disputes, dismissed claims and resolved cases. They do not establish fault or product harm. No general reviews, company lawsuits or regulatory notices are used as complaint records.

Public indexes omit many complaints, including unpublished and newly filed ones. Excerpts, brand spelling, listings and product names can be incomplete. This screen can miss matches or exclude unrelated variants. It cannot certify that a product has never received a complaint.

These two specific product exclusions are retained even if results change.

- [Mamaearth Ultra-Light Indian Sunscreen](https://www.casemine.com/judgement/in/6ac665c6fa15245e96825eba)
- [WishCare Niacinamide Oil Balance Sunscreen](https://www.casemine.com/judgement/in/6998e3d960cb4f502f3bcefc)

The [Derma Co sunscreen case](https://www.casemine.com/judgement/in/69a1c98f46c7463bc6fe8c67) did not identify the precise product, so it does not exclude any sunscreen.

Run `python3 -m unittest` to check the screening logic without sending requests.

## Ingredient screening

Search shows up to five distinct picks. We look at up to 50 Myntra results and twelve per other store, requesting up to 18 detail pages per store in groups of six. A search with no qualifying match can trigger a second search for the category. These alternatives are labelled and may differ in attributes such as SPF, size or shade. We refresh up to six matching saved shampoos separately. Saved formulas may be used for the same listing. Confirm current labels and prices before purchase.

The rules in web/picks.js require at least eight comma-separated entries and a recognised ingredient role for the product type. Marketing claims and list fragments can still slip through. We withhold profile exclusions, hard stops, possible PFAS, formaldehyde releasers, isothiazolinones and formulas with three or more watchlist groups. Sensitive profiles also exclude fragrance, drying alcohol and potential irritant flags. These are conservative selection preferences. Flag counts cannot measure risk. We rank by search intent, skin profile, ingredient roles, number of flagged groups and label freshness, then favour current and lower prices. After screening, we group shade, size and store duplicates by brand and category using marketplace colour links, normalised names and ingredient lists. The highest-ranked eligible listing represents each group. Irregular names can cause missed or incorrect matches. Sorting reorders the shortlist. Saved products still undergo the checks. Ingredient roles do not prove finished-product effectiveness.

Rules in web/main.js screen for selected allergens, irritants, medicinal actives and other concerns. Profile exclusions use substring matches and may miss spelling variants. Ranking uses matched ingredients and flags, not clinical evidence about the finished product. A missing flag doesn't establish safety. Concentration, exposure, interactions and individual medical conditions are not assessed.

Further reading

- [FDA cosmetic allergens](https://www.fda.gov/cosmetics/cosmetic-ingredients/allergens-cosmetics)
- [American Academy of Dermatology on pregnancy skin care](https://www.aad.org/public/everyday-care/skin-care-secrets/routine/pregnancy-skin-care)
- [WHO on mercury in skin lightening products](https://www.who.int/publications/i/item/WHO-CED-PHE-EPE-19.13)

Product photos and listing text are from Myntra, with source URLs in web/products.json, web/shampoos.json and web/extra.json. DM Sans is included under the SIL Open Font License in OFL.txt.

## US cases and recalls

Open **Safety checks** to see which sources responded for the current results. Skinwise also sends brand and product search terms to [CaseMine US](https://www.casemine.com/search/us/) and downloads the public [FDA recall index](https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts). Lookups are cached in 15-minute intervals. The app checks first-page US summaries for language suggesting a consumer claim and a matching product. The FDA check looks for matching brand and product descriptions in selected beauty categories. The index is a recent selection, not a complete recall history. US sources supplement the Indian checks. If a US source fails, products can still appear, and Safety checks reports the gap.

Saved rules also withhold selected waterproof mascaras named in [Hicks v. L’Oréal](https://www.casemine.com/judgement/us/66ef9d54db992e04c842f0d8) and TRESemmé Keratin Smooth shampoo linked to [Castillo v. Unilever](https://www.casemine.com/judgement/us/63ae6b6dae26300cb1d6dacc). These are name matches. Allegations do not prove injury or cancer causation. Indian formulations and newer batches may differ. Product labels alone cannot identify unlisted contaminants.

**Check a batch** compares a 12-digit UPC and lot code from the can against the [manufacturer’s lot list](https://cdn.sanity.io/files/92ui5egz/production/37c6fa84b8f3c825ef1d86bb3ba90d54417e795a.pdf) for the [October 2022 US Unilever aerosol recall](https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts/unilever-issues-voluntary-us-recall-select-dry-shampoos-due-potential-presence-benzene). Codes stay in the browser. Matching dry shampoo variants without verifiable lot information are withheld as a precaution. A matching name alone cannot confirm a recall of an Indian can. A missing code in this one list cannot establish safety. The checker does not override product screening.
