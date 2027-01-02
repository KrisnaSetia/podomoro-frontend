import { PwaUpdatePrompt } from '@/src/components/PwaUpdatePrompt';
import { ToastContainer } from '@/src/components/ToastContainer';
import { SessionProvider } from '@/src/context/SessionContext';
import { UiFeedbackProvider } from '@/src/context/UiFeedbackContext';
import { StoreProvider } from '@/src/context/StoreContext';
import { AppRouter } from '@/src/routes/AppRouter';

export default function App() {
  return (
    <UiFeedbackProvider>
      <SessionProvider>
        <StoreProvider>
          <AppRouter />
        </StoreProvider>
        <PwaUpdatePrompt />
        <ToastContainer />
      </SessionProvider>
    </UiFeedbackProvider>
  );
}
