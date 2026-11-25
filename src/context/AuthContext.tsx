"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type { User } from "@/types";
import { getMeApi, logoutApi } from "@/lib/api-client";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  setUser: (user: User | null) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// Ye AuthProvider component poore app ko /api/auth/me se sync global user state, refresh aur logout functions deta hai. Input: children ReactNode. Output: Context Provider JSX.
export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Ye function backend /api/auth/me se current user session fetch karke state update karta hai. Input: koi nahi. Output: Promise<void>.
  const refreshUser = useCallback(async () => {
    try {
      const data = await getMeApi();
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Component mount hone par initial auth session check karte hain
  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  // Ye function user ko logout karke auth state clear karta hai aur Home page par redirect karta hai. Input: koi nahi. Output: Promise<void>.
  const logout = useCallback(async () => {
    try {
      await logoutApi();
    } finally {
      setUser(null);
      router.push("/");
      router.refresh();
    }
  }, [router]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        setUser,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// Ye custom hook AuthContext se user state aur auth helpers return karta hai. Input: koi nahi. Output: AuthContextValue.
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth hook ko AuthProvider ke andar use karna zaruri hai.");
  }
  return context;
}
