import { createContext, useContext, useState, useCallback } from 'react';

const ToastContext = createContext(null);
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  const styles = {
    success: 'bg-emerald-600', error: 'bg-red-600', info: 'bg-brand-600',
  };
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] space-y-2">
        {toasts.map((t) => (
          <div key={t.id} className={`${styles[t.type]} text-white px-4 py-3 rounded-lg shadow-lg text-sm max-w-xs animate-pulse`}>
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
