import { useLoad } from '../api.js';
import { PageHead } from '../components/ui.jsx';

const SOURCES = [
  ['European Commission CosIng', 'https://single-market-economy.ec.europa.eu/sectors/cosmetics/cosmetic-ingredient-database_en', 'Ingredient names and functions'],
  ['US FDA: Alpha Hydroxy Acids', 'https://www.fda.gov/cosmetics/cosmetic-ingredients/alpha-hydroxy-acids', 'Sun sensitivity with AHAs'],
  ['American Academy of Dermatology', 'https://www.aad.org/public/everyday-care/skin-care-secrets/anti-aging/retinoid-retinol', 'Using retinoids'],
  ['DermNet: Topical therapy for acne', 'https://dermnetnz.org/cme/follicular/topical-therapy-for-acne', 'Acne treatments and irritation'],
];

export default function About() {
  const library = useLoad('/ingredients');
  return (
    <div className="narrow prose">
      <PageHead title="Safety, sources & privacy" />
      <h2>What SkinCheck can and cannot tell you</h2>
      <ul>
        <li>It gives general information. It does not diagnose skin conditions.</li>
        <li>Results depend on the ingredient list you enter.</li>
        <li>A repeated ingredient does not always mean two products cannot be used together.</li>
        <li>Suitability depends on strength, formula and how often you use a product. Labels rarely show the strength, so we never calculate a total.</li>
        <li>Test new products carefully. See a dermatologist if you have a strong or unusual reaction.</li>
      </ul>
      <h2>How our rules work</h2>
      <p>SkinCheck uses written rules, not AI. We match each name on your list with our database{library.data && ` of ${library.data.ingredients.length} ingredients`}, then apply rules such as “the same exfoliating acid in two products”. Each rule links to its source. When we do not recognise a name, we say so.</p>
      <ul>{SOURCES.map(([name, url, use]) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{name}</a>: {use.toLowerCase()}</li>)}</ul>
      <h2>Your data</h2>
      <ul>
        <li>We store your name, email, skin profile, products, routine, reports and diary so the website can work.</li>
        <li>If you use Google, we receive your name, email and picture. We never see your Google password.</li>
        <li>If you use a password, we store only a one-way hash of it.</li>
        <li>We use one cookie, to keep you signed in. There is no advertising or tracking.</li>
        <li>Admins can see account details and how many products you saved, but not your skin profile or diary.</li>
        <li>We record when admins sign in and out, and keep that for 90 days. We do not keep this history for other users.</li>
        <li>You can delete your account and all its data at any time on the Account page.</li>
      </ul>
    </div>
  );
}
