import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

const DEMO_SESSION_KEY = "cn_faculty_demo_user";

export interface FacultyUser {
  id: number | string;
  email: string;
  full_name: string;
  role: string;
}

interface AuthContextType {
  user: FacultyUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const DEMO_USER: FacultyUser = {
  id: "DEMO-FACULTY",
  email: "faculty@example.com",
  full_name: "Demo Faculty",
  role: "faculty",
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<FacultyUser | null>(null);
  const [loading, setLoading] = useState(true);

  // Restore the demo session after refreshing the page.
  useEffect(() => {
    try {
      const savedUser = sessionStorage.getItem(DEMO_SESSION_KEY);

      if (savedUser) {
        const parsedUser = JSON.parse(savedUser);

        if (parsedUser?.role?.toLowerCase() === "faculty") {
          setUser(parsedUser);
        }
      }
    } catch {
      sessionStorage.removeItem(DEMO_SESSION_KEY);
    } finally {
      setLoading(false);
    }
  }, []);

  // Temporary frontend-only demo login. No backend requests.
  async function login(email: string, password: string) {
    const validEmail = "faculty@example.com";
    const validPassword = "Faculty@123";

    if (
      email.trim().toLowerCase() !== validEmail ||
      password !== validPassword
    ) {
      throw new Error("Invalid demo email or password.");
    }

    sessionStorage.setItem(
      DEMO_SESSION_KEY,
      JSON.stringify(DEMO_USER)
    );

    setUser(DEMO_USER);
  }

  // Clear the local demo session.
  async function logout() {
    sessionStorage.removeItem(DEMO_SESSION_KEY);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
