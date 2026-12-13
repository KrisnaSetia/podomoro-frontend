import { ToastContainer } from '@/src/components/ToastContainer';
import { SessionProvider } from '@/src/context/SessionContext';
import { StoreProvider } from '@/src/context/StoreContext';
import { AppRouter } from '@/src/routes/AppRouter';

export default function App() {
  return (
    <StoreProvider>
      <SessionProvider>
        <AppRouter />
        <ToastContainer />
      </SessionProvider>
    </StoreProvider>
  );
}
