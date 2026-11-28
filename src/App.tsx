import { Layout } from './components/Layout';
import { Link, RouterProvider, useRouter } from './context/RouterContext';
import { StoreProvider } from './context/StoreContext';
import {
  LoginPage,
  MyAccountPage,
  MyOrdersPage,
  RegisterPage,
  WishlistPage,
} from './pages/AccountPages';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { CartPage } from './pages/CartPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { HomePage } from './pages/HomePage';
import {
  AboutPage,
  ContactPage,
  FaqPage,
  PrivacyPolicyPage,
  ReturnPolicyPage,
  ShippingPolicyPage,
  TermsPage,
} from './pages/InfoPages';
import { OrderSuccessPage } from './pages/OrderSuccessPage';
import { OrderTrackingPage } from './pages/OrderTrackingPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ShopPage } from './pages/ShopPage';

function AppRoutes() {
  const { pathname } = useRouter();
  const cleanPath = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;

  if (cleanPath === '/') return <HomePage />;
  if (cleanPath === '/shop') return <ShopPage />;
  if (cleanPath === '/search') return <ShopPage isSearchMode />;
  if (cleanPath === '/categories') return <CategoriesPage />;
  if (cleanPath.startsWith('/product/')) {
    const slug = decodeURIComponent(cleanPath.slice('/product/'.length));
    return <ProductDetailPage slug={slug} />;
  }
  if (cleanPath === '/cart') return <CartPage />;
  if (cleanPath === '/checkout') return <CheckoutPage />;
  if (cleanPath === '/order-success') return <OrderSuccessPage />;
  if (cleanPath === '/track-order') return <OrderTrackingPage />;
  if (cleanPath === '/login') return <LoginPage />;
  if (cleanPath === '/register') return <RegisterPage />;
  if (cleanPath === '/account') return <MyAccountPage />;
  if (cleanPath === '/orders') return <MyOrdersPage />;
  if (cleanPath === '/wishlist') return <WishlistPage />;
  if (cleanPath === '/about') return <AboutPage />;
  if (cleanPath === '/contact') return <ContactPage />;
  if (cleanPath === '/faq') return <FaqPage />;
  if (cleanPath === '/privacy-policy') return <PrivacyPolicyPage />;
  if (cleanPath === '/terms') return <TermsPage />;
  if (cleanPath === '/shipping-policy') return <ShippingPolicyPage />;
  if (cleanPath === '/return-policy') return <ReturnPolicyPage />;
  if (cleanPath === '/admin') return <AdminDashboardPage />;

  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center">
      <h1 className="text-3xl font-bold text-slate-900">Page Not Found</h1>
      <p className="mt-2 text-sm text-slate-600">
        The page you requested does not exist in Apna Shopping Store.
      </p>
      <Link
        to="/"
        className="mt-6 inline-block px-6 py-3 rounded-md bg-blue-700 text-white text-sm font-semibold"
      >
        Return to Home
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <RouterProvider>
      <StoreProvider>
        <Layout>
          <AppRoutes />
        </Layout>
      </StoreProvider>
    </RouterProvider>
  );
}
