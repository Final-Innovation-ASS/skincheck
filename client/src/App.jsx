import { Link, Navigate, Route, Routes } from 'react-router';
import './styles.css';
import { AuthProvider, useAuth } from './auth.jsx';
import SessionGuard from './components/SessionGuard.jsx';
import Layout from './components/Layout.jsx';
import { Empty, FeedbackProvider, SignInPrompt } from './components/ui.jsx';
import Home from './pages/Home.jsx';
import SignIn from './pages/SignIn.jsx';
import Profile from './pages/Profile.jsx';
import Results from './pages/Results.jsx';
import Ingredients from './pages/Ingredients.jsx';
import Product from './pages/Product.jsx';
import Checker from './pages/Checker.jsx';
import Routine from './pages/Routine.jsx';
import History from './pages/History.jsx';
import Report from './pages/ReportPage.jsx';
import Premium from './pages/Premium.jsx';
import Account from './pages/Account.jsx';
import Admin from './pages/Admin.jsx';
import About from './pages/About.jsx';
import Privacy from './pages/Privacy.jsx';

// This only decides what to show. The server checks every request again.
function Private({ what, admin, children }) {
  const { user } = useAuth();
  if (!user) return <SignInPrompt what={what} />;
  if (admin && user.role !== 'admin') return <Empty title="Admins only" action={<Link className="btn" to="/">Go home</Link>}>Your account does not have access to this page.</Empty>;
  return children;
}

export default function App() {
  return (
    <FeedbackProvider>
      <AuthProvider>
        <SessionGuard />
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="login" element={<SignIn />} />
            <Route path="register" element={<SignIn />} />
            <Route path="ingredients" element={<Ingredients />} />
            <Route path="premium" element={<Premium />} />
            <Route path="about" element={<About />} />
            <Route path="privacy" element={<Privacy />} />
            <Route path="profile" element={<Private what="Your skin guide is saved to your account."><Results /></Private>} />
            <Route path="profile/edit" element={<Private what="Your skin profile is saved to your account."><Profile /></Private>} />
            <Route path="results" element={<Navigate to="/profile" replace />} />
            <Route path="products/:id" element={<Private what="Your products are saved to your account."><Product /></Private>} />
            <Route path="checker" element={<Private what="The checker compares products you have saved."><Checker /></Private>} />
            <Route path="routine" element={<Private what="Your routine is saved to your account."><Routine /></Private>} />
            <Route path="history" element={<Private what="Your reports and skin diary are saved to your account."><History /></Private>} />
            <Route path="history/:id" element={<Private what="Your reports are saved to your account."><Report /></Private>} />
            <Route path="account" element={<Private what="Sign in to manage your account."><Account /></Private>} />
            <Route path="admin" element={<Private admin what="The admin area needs an admin account."><Admin /></Private>} />
            <Route path="*" element={<Empty title="Page not found" action={<Link className="btn" to="/">Go home</Link>}>The link may be old or mistyped.</Empty>} />
          </Route>
        </Routes>
      </AuthProvider>
    </FeedbackProvider>
  );
}
