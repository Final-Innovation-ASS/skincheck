// Starter ingredient database. Each entry starts as "source not checked":
// the team should compare it with its source and tick it in the Admin page.
const COSING = ['European Commission CosIng', 'https://single-market-economy.ec.europa.eu/sectors/cosmetics/cosmetic-ingredient-database_en'];
const FDA_AHA = ['US FDA: Alpha Hydroxy Acids', 'https://www.fda.gov/cosmetics/cosmetic-ingredients/alpha-hydroxy-acids'];
const AAD_RETINOID = ['American Academy of Dermatology: Retinoid or retinol?', 'https://www.aad.org/public/everyday-care/skin-care-secrets/anti-aging/retinoid-retinol'];
const NIACINAMIDE = ['Cosmeceutical Aptitudes of Niacinamide: A Review', 'https://pubmed.ncbi.nlm.nih.gov/34844552/'];
const DERMNET_ACNE = ['DermNet: Topical therapy for acne', 'https://dermnetnz.org/cme/follicular/topical-therapy-for-acne'];

const SUN = 'May make skin more sensitive to the sun. Use sunscreen in the daytime.';
const STRONG = 'Can cause dryness, stinging or peeling, especially when used often.';
const PREGNANCY = 'Not recommended during pregnancy or when planning one; ask a doctor.';

const i = (inci_name, common_name, aliases, functions, description, extra = {}) => ({
  inci_name, common_name, aliases, functions, description,
  active_group: null, concerns: [], caution_for: [], precautions: '', source: COSING, ...extra,
});

export const ingredients = [
  // Exfoliating acids
  i('Salicylic Acid', 'Salicylic Acid', ['BHA', 'Beta Hydroxy Acid'], ['Exfoliating', 'Acne care'], 'An oil-soluble acid that loosens dead skin cells inside pores.', { active_group: 'bha', concerns: ['acne', 'excess_oil', 'large_pores'], caution_for: ['sensitivity', 'dryness'], precautions: `${STRONG} Avoid if you are allergic to aspirin.`, source: DERMNET_ACNE }),
  i('Betaine Salicylate', 'Betaine Salicylate', [], ['Exfoliating'], 'A salicylic acid derivative often used as a gentler BHA.', { active_group: 'bha', concerns: ['acne', 'large_pores'], caution_for: ['sensitivity', 'dryness'], precautions: STRONG }),
  i('Glycolic Acid', 'Glycolic Acid', [], ['Exfoliating', 'Brightening'], 'The smallest AHA. It loosens dead cells on the skin surface.', { active_group: 'aha', concerns: ['acne_marks', 'large_pores'], caution_for: ['sensitivity', 'dryness'], precautions: `${STRONG} ${SUN}`, source: FDA_AHA }),
  i('Lactic Acid', 'Lactic Acid', [], ['Exfoliating', 'Hydrating'], 'An AHA that exfoliates the surface and also holds water in the skin.', { active_group: 'aha', concerns: ['acne_marks', 'dryness'], caution_for: ['sensitivity'], precautions: `${STRONG} ${SUN}`, source: FDA_AHA }),
  i('Mandelic Acid', 'Mandelic Acid', [], ['Exfoliating'], 'A larger AHA that enters the skin more slowly than glycolic acid.', { active_group: 'aha', concerns: ['acne', 'acne_marks'], caution_for: ['sensitivity', 'dryness'], precautions: `${STRONG} ${SUN}`, source: FDA_AHA }),
  i('Gluconolactone', 'Gluconolactone (PHA)', ['PHA', 'Polyhydroxy Acid'], ['Exfoliating', 'Hydrating'], 'A PHA: a large, mild exfoliating acid that also attracts water.', { active_group: 'pha', concerns: ['large_pores', 'dryness'], caution_for: ['sensitivity'], precautions: 'Milder than most acids, but still counts as an exfoliating step.' }),

  // Other strong actives
  i('Retinol', 'Retinol (Vitamin A)', ['Vitamin A'], ['Skin renewal', 'Smoothing'], 'A form of vitamin A that supports skin renewal over months of use.', { active_group: 'retinoid', concerns: ['acne', 'acne_marks', 'large_pores'], caution_for: ['sensitivity', 'dryness'], precautions: `Start with a low strength every other night. ${SUN} ${PREGNANCY}`, source: AAD_RETINOID }),
  i('Retinal', 'Retinal (Retinaldehyde)', ['Retinaldehyde'], ['Skin renewal', 'Smoothing'], 'A form of vitamin A one step closer to the active form than retinol.', { active_group: 'retinoid', concerns: ['acne', 'acne_marks'], caution_for: ['sensitivity', 'dryness'], precautions: `Start slowly, every other night. ${SUN} ${PREGNANCY}`, source: AAD_RETINOID }),
  i('Retinyl Palmitate', 'Retinyl Palmitate', ['Vitamin A Palmitate'], ['Skin conditioning'], 'A mild vitamin A ester.', { active_group: 'retinoid', caution_for: ['sensitivity'], precautions: `Milder than retinol. ${PREGNANCY}`, source: AAD_RETINOID }),
  i('Hydroxypinacolone Retinoate', 'Hydroxypinacolone Retinoate (HPR)', ['HPR', 'Granactive Retinoid'], ['Skin renewal'], 'A newer retinoid ester used in cosmetic serums.', { active_group: 'retinoid', concerns: ['acne_marks'], caution_for: ['sensitivity', 'dryness'], precautions: `Start slowly. ${PREGNANCY}`, source: AAD_RETINOID }),
  i('Benzoyl Peroxide', 'Benzoyl Peroxide', ['BPO'], ['Acne care'], 'Reduces acne-causing bacteria on the skin.', { active_group: 'benzoyl_peroxide', concerns: ['acne'], caution_for: ['sensitivity', 'dryness'], precautions: `${STRONG} It can bleach towels and clothing.`, source: DERMNET_ACNE }),
  i('Ascorbic Acid', 'Vitamin C (Ascorbic Acid)', ['Vitamin C', 'L-Ascorbic Acid'], ['Antioxidant', 'Brightening'], 'Pure vitamin C, an antioxidant used to brighten dull or uneven skin.', { active_group: 'vitamin_c', concerns: ['acne_marks'], caution_for: ['sensitivity'], precautions: 'High-strength or low-pH formulas may sting.' }),
  i('Azelaic Acid', 'Azelaic Acid', [], ['Acne care', 'Brightening'], 'An acid that helps with blemishes and uneven tone without being a classic exfoliant.', { active_group: 'azelaic_acid', concerns: ['acne', 'acne_marks'], caution_for: ['sensitivity'], precautions: 'May tingle or itch when first used.', source: DERMNET_ACNE }),

  // Gentler actives
  i('Niacinamide', 'Niacinamide (Vitamin B3)', ['Nicotinamide', 'Vitamin B3'], ['Brightening', 'Skin conditioning', 'Oil control'], 'A form of vitamin B3 that supports the skin barrier and helps balance oil.', { active_group: 'niacinamide', concerns: ['excess_oil', 'large_pores', 'acne_marks', 'acne'], precautions: 'Usually well tolerated. High strengths may cause flushing in some people.', source: NIACINAMIDE }),
  i('Sodium Ascorbyl Phosphate', 'Sodium Ascorbyl Phosphate', ['SAP'], ['Antioxidant'], 'A more stable, milder form of vitamin C.', { active_group: 'vitamin_c', concerns: ['acne_marks'], precautions: 'Usually milder than pure ascorbic acid.' }),
  i('Ascorbyl Glucoside', 'Ascorbyl Glucoside', [], ['Antioxidant', 'Brightening'], 'A stable vitamin C derivative joined to glucose.', { active_group: 'vitamin_c', concerns: ['acne_marks'], precautions: 'Usually milder than pure ascorbic acid.' }),
  i('3-O-Ethyl Ascorbic Acid', 'Ethyl Ascorbic Acid', ['Ethyl Ascorbic Acid'], ['Antioxidant', 'Brightening'], 'A stable vitamin C derivative.', { active_group: 'vitamin_c', concerns: ['acne_marks'] }),
  i('Tranexamic Acid', 'Tranexamic Acid', [], ['Brightening'], 'Used in products for uneven tone and dark marks.', { active_group: 'tranexamic_acid', concerns: ['acne_marks'] }),
  i('Alpha-Arbutin', 'Alpha Arbutin', [], ['Brightening'], 'Used to improve the look of dark spots.', { active_group: 'arbutin', concerns: ['acne_marks'] }),
  i('Zinc PCA', 'Zinc PCA', [], ['Oil control'], 'A zinc salt used in products for oily skin.', { active_group: 'zinc', concerns: ['excess_oil', 'acne'] }),

  // Hydrating
  i('Glycerin', 'Glycerin', ['Glycerol', 'Glycerine'], ['Hydrating'], 'A humectant: it draws water into the outer layer of skin.', { concerns: ['dryness', 'sensitivity'] }),
  i('Hyaluronic Acid', 'Hyaluronic Acid', ['HA'], ['Hydrating'], 'Holds water at the skin surface so it feels plump and smooth.', { concerns: ['dryness'] }),
  i('Sodium Hyaluronate', 'Sodium Hyaluronate', [], ['Hydrating'], 'The salt form of hyaluronic acid, common in serums.', { concerns: ['dryness'] }),
  i('Butylene Glycol', 'Butylene Glycol', ['1,3-Butylene Glycol'], ['Hydrating', 'Solvent'], 'Helps ingredients dissolve and keeps skin moist.'),
  i('Propanediol', 'Propanediol', ['1,3-Propanediol'], ['Hydrating', 'Solvent'], 'A light humectant and solvent.'),
  i('Propylene Glycol', 'Propylene Glycol', [], ['Hydrating', 'Solvent'], 'A humectant that also helps other ingredients enter the skin.', { caution_for: ['sensitivity'], precautions: 'Can irritate some people with sensitive skin.' }),
  i('Betaine', 'Betaine', ['Trimethylglycine'], ['Hydrating'], 'A humectant found naturally in sugar beet.', { concerns: ['dryness'] }),
  i('Sodium PCA', 'Sodium PCA', [], ['Hydrating'], "Part of the skin's own natural moisturising factor.", { concerns: ['dryness'] }),
  i('Urea', 'Urea', ['Carbamide'], ['Hydrating', 'Softening'], 'Hydrates at low strengths and softens rough skin at higher ones.', { concerns: ['dryness'], caution_for: ['sensitivity'], precautions: 'May sting on broken or irritated skin.' }),

  // Soothing and barrier support
  i('Panthenol', 'Panthenol (Vitamin B5)', ['D-Panthenol', 'Dexpanthenol', 'Provitamin B5', 'Vitamin B5'], ['Soothing', 'Barrier support'], 'Provitamin B5. It hydrates and helps skin feel calm.', { concerns: ['sensitivity', 'dryness'] }),
  i('Ceramide NP', 'Ceramide NP', ['Ceramide', 'Ceramides', 'Ceramide 3'], ['Barrier support'], 'A lipid that is naturally part of the skin barrier.', { concerns: ['sensitivity', 'dryness'] }),
  i('Ceramide AP', 'Ceramide AP', ['Ceramide 6 II'], ['Barrier support'], 'A skin-identical lipid, usually combined with other ceramides.', { concerns: ['dryness'] }),
  i('Ceramide EOP', 'Ceramide EOP', ['Ceramide 1'], ['Barrier support'], 'A skin-identical lipid, usually combined with other ceramides.', { concerns: ['dryness'] }),
  i('Cholesterol', 'Cholesterol', [], ['Barrier support'], 'A lipid that works together with ceramides in the skin barrier.', { concerns: ['dryness'] }),
  i('Allantoin', 'Allantoin', [], ['Soothing'], 'A skin-softening, calming ingredient.', { concerns: ['sensitivity'] }),
  i('Centella Asiatica Extract', 'Centella Asiatica (Cica)', ['Cica', 'Centella Asiatica', 'Gotu Kola Extract', 'Centella Asiatica Leaf Extract'], ['Soothing'], 'A plant extract (bua bok in Thai) used in calming products.', { concerns: ['sensitivity', 'acne'] }),
  i('Madecassoside', 'Madecassoside', [], ['Soothing', 'Antioxidant'], 'A compound from Centella asiatica.', { concerns: ['sensitivity'] }),
  i('Aloe Barbadensis Leaf Juice', 'Aloe Vera', ['Aloe Vera', 'Aloe Vera Gel'], ['Soothing', 'Hydrating'], 'Light, watery plant juice that hydrates and cools.', { concerns: ['sensitivity', 'dryness'] }),
  i('Camellia Sinensis Leaf Extract', 'Green Tea Extract', ['Green Tea Extract', 'Green Tea'], ['Antioxidant', 'Soothing'], 'An antioxidant plant extract.', { concerns: ['excess_oil'] }),

  // Emollients
  i('Squalane', 'Squalane', [], ['Moisturising'], 'A light, stable oil that softens skin and reduces water loss.', { concerns: ['dryness', 'sensitivity'] }),
  i('Dimethicone', 'Dimethicone', ['Polydimethylsiloxane'], ['Skin protecting', 'Smoothing'], 'A silicone that smooths skin and slows water loss.', { concerns: ['dryness'] }),
  i('Butyrospermum Parkii Butter', 'Shea Butter', ['Shea Butter'], ['Moisturising'], 'A rich plant butter.', { concerns: ['dryness'], precautions: 'Rich texture; may feel heavy on oily skin.' }),
  i('Petrolatum', 'Petrolatum', ['Petroleum Jelly', 'Vaseline'], ['Skin protecting'], 'Forms a layer on the skin that slows water loss.', { concerns: ['dryness'], precautions: 'Heavy texture; may feel greasy.' }),

  // Sunscreen filters
  i('Zinc Oxide', 'Zinc Oxide', ['CI 77947'], ['UV filter'], 'A mineral sunscreen filter.', { concerns: ['sensitivity'] }),
  i('Titanium Dioxide', 'Titanium Dioxide', ['CI 77891'], ['UV filter', 'Colourant'], 'A mineral sunscreen filter and white pigment.'),

  // Often relevant for sensitive skin
  i('Parfum', 'Fragrance', ['Fragrance', 'Perfume', 'Aroma'], ['Fragrance'], 'A mixture of scent ingredients. Labels do not have to list every one.', { active_group: 'fragrance', caution_for: ['sensitivity'], precautions: 'A common cause of skin reactions in people who are sensitive to it.' }),
  i('Limonene', 'Limonene', ['D-Limonene'], ['Fragrance'], 'A citrus scent ingredient.', { active_group: 'fragrance', caution_for: ['sensitivity'], precautions: 'May cause reactions in people sensitive to fragrance.' }),
  i('Linalool', 'Linalool', [], ['Fragrance'], 'A floral scent ingredient.', { active_group: 'fragrance', caution_for: ['sensitivity'], precautions: 'May cause reactions in people sensitive to fragrance.' }),
  i('Alcohol Denat.', 'Denatured Alcohol', ['Alcohol', 'Ethanol', 'SD Alcohol', 'Denatured Alcohol'], ['Solvent'], 'A fast-drying alcohol that makes products feel light.', { active_group: 'drying_alcohol', caution_for: ['sensitivity', 'dryness'], precautions: 'May feel drying or sting when high on the ingredient list.' }),
  i('Melaleuca Alternifolia Leaf Oil', 'Tea Tree Oil', ['Tea Tree Oil', 'Tea Tree Leaf Oil'], ['Acne care', 'Fragrance'], 'An essential oil used in blemish products.', { active_group: 'essential_oil', concerns: ['acne'], caution_for: ['sensitivity'], precautions: 'Essential oils can irritate or cause allergic reactions.' }),

  // Everyday base ingredients
  i('Aqua', 'Water', ['Water', 'Eau', 'Purified Water', 'Deionized Water'], ['Solvent'], 'The base of most skincare products.'),
  i('Phenoxyethanol', 'Phenoxyethanol', [], ['Preservative'], 'Keeps bacteria and mould from growing in the product.'),
  i('Citric Acid', 'Citric Acid', [], ['pH adjuster'], 'Usually added in small amounts to set the pH, not to exfoliate.'),
  i('Tocopherol', 'Vitamin E', ['Vitamin E'], ['Antioxidant'], 'Protects oils in the product and conditions skin.'),
  i('Carbomer', 'Carbomer', [], ['Texture'], 'Thickens water into a gel.'),
  i('Xanthan Gum', 'Xanthan Gum', [], ['Texture'], 'A natural thickener.'),
  i('Disodium EDTA', 'Disodium EDTA', [], ['Stabiliser'], 'Helps the formula stay stable.'),
  i('Cetearyl Alcohol', 'Cetearyl Alcohol', ['Cetostearyl Alcohol'], ['Softening', 'Texture'], 'A waxy fatty alcohol. Unlike denatured alcohol, it is not drying.'),
  i('Cetyl Alcohol', 'Cetyl Alcohol', [], ['Softening', 'Texture'], 'A waxy fatty alcohol. Unlike denatured alcohol, it is not drying.'),
  i('Caprylic/Capric Triglyceride', 'Caprylic/Capric Triglyceride', ['MCT Oil'], ['Moisturising'], 'A light, skin-softening oil made from plant fats.'),
  i('Ethylhexylglycerin', 'Ethylhexylglycerin', [], ['Preservative booster'], 'Helps preservatives work better.'),
  i('Cocamidopropyl Betaine', 'Cocamidopropyl Betaine', [], ['Cleansing'], 'A mild cleansing agent.'),
  i('Sodium Lauryl Sulfate', 'Sodium Lauryl Sulfate (SLS)', ['SLS'], ['Cleansing'], 'A strong cleansing agent.', { active_group: 'sulfate', caution_for: ['sensitivity', 'dryness'], precautions: 'Can be drying or irritating.' }),
];
