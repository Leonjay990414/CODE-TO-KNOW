import React, { createContext, useContext } from 'react';

interface SharedLayoutContextValue {
  hasShellNavbar: boolean;
}

const SharedLayoutContext = createContext<SharedLayoutContextValue>({
  hasShellNavbar: false,
});

export const SharedLayoutProvider: React.FC<{
  hasShellNavbar?: boolean;
  children: React.ReactNode;
}> = ({ hasShellNavbar = true, children }) => {
  return (
    <SharedLayoutContext.Provider value={{ hasShellNavbar }}>
      {children}
    </SharedLayoutContext.Provider>
  );
};

export const useSharedLayout = (): SharedLayoutContextValue => useContext(SharedLayoutContext);
