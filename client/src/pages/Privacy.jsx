import { Link } from 'react-router';
import { PageHead } from '../components/ui.jsx';

/** Google asks for a public page that says how the website uses data from Google accounts. Keep it true when the code changes. */
export default function Privacy() {
  return (
    <div className="narrow prose">
      <PageHead title="Privacy policy">Last updated 1 January 2027</PageHead>
      <p>SkinCheck is a university project that helps people check skincare ingredients and plan a routine. This page explains what we store and why.</p>
      <h2>What we receive from Google</h2>
      <p>If you choose “Continue with Google”, Google sends us your name, email address, profile picture and a Google account ID. We use them only to create your account, sign you in and show your name and picture. We never see your Google password, and we cannot open your Gmail, Drive or contacts.</p>
      <h2>What else we store</h2>
      <ul>
        <li>What you enter: your skin profile, products, routine, reports and skin diary.</li>
        <li>If you use a password, only a one-way hash of it.</li>
        <li>When you created your account and when you last signed in.</li>
        <li>When admins sign in and out, with their name and email. We keep this for 90 days, even if the admin account is deleted.</li>
      </ul>
      <h2>How we use and share it</h2>
      <ul>
        <li>We use your data only to run SkinCheck. We do not sell it or use it for advertising.</li>
        <li>Our website and database run on Amazon Web Services (AWS), which processes the data for us. We do not share it with anyone else, unless the law requires it.</li>
        <li>SkinCheck admins can see your account details and how many products you saved, but not your skin profile or diary.</li>
      </ul>
      <h2>Cookies</h2>
      <p>We use one cookie to keep you signed in, and a short-lived one while you sign in with Google. There are no advertising or tracking cookies.</p>
      <h2>How long we keep it, and how to delete it</h2>
      <p>We keep your data until you delete your account. You can do that at any time on the <Link to="/account">Account page</Link>, and everything listed above is deleted right away, except the admin sign-in record. You can also remove SkinCheck from your <a href="https://myaccount.google.com/connections" target="_blank" rel="noreferrer">Google account</a>.</p>
      <h2>Contact</h2>
      <p>Ask us a question on our <a href="https://github.com/Final-Innovation-ASS/skincheck/issues" target="_blank" rel="noreferrer">project page</a>. Messages there are public, so please do not include personal information.</p>
    </div>
  );
}
