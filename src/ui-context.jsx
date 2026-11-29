import { createContext, useContext } from 'react';
export const UICtx = createContext(null);
export const useUI = () => useContext(UICtx);
