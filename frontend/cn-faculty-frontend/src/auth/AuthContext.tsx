import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

const SESSION_KEY = "cn_faculty_user";

export interface FacultyUser {
  id: string;
  college_id: string;
  email?: string;
  full_name: string;
  role: string;
  is_active: boolean;
}

interface AuthContextType {
  user: FacultyUser | null;
  loading: boolean;
  login: (collegeId: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<FacultyUser | null>(null);
  const [loading, setLoading] = useState(true);

  // Fetch the authenticated user's identity from FastAPI.
  async function fetchCurrentUser(collegeId: string): Promise<FacultyUser> {
    const response = await fetch(`${API_BASE_URL}/auth/me`, {
      method: "GET",
      headers: {
        "X-Dev-User": collegeId,
      },
    });

    if (!response.ok) {
      let message = "Authentication failed.";

      try {
        const data = await response.json();
        message = data.detail || message;
      } catch {
        // Keep the default error message.
      }

      throw new Error(message);
    }

    const data = await response.json();

    return {
      id: data.id,
      college_id: data.college_id,
      full_name: data.full_name,
      role: data.role.toLowerCase(),
      is_active: data.is_active,
    };
  }

  // Restore the session after refreshing the page.
  useEffect(() => {
    async function restoreSession() {
      const savedCollegeId = sessionStorage.getItem(SESSION_KEY);

      if (!savedCollegeId) {
        setLoading(false);
        return;
      }

      try {
        const currentUser = await fetchCurrentUser(savedCollegeId);
        setUser(currentUser);
      } catch (error) {
        console.error("Session restoration failed:", error);
        sessionStorage.removeItem(SESSION_KEY);
        setUser(null);
      } finally {
        setLoading(false);
      }
    }

    restoreSession();
  }, []);

  // Authenticate using the backend development identity.
  async function login(collegeId: string) {
    const normalizedId = collegeId.trim().toUpperCase();

    if (!normalizedId) {
      throw new Error("Please enter your College ID.");
    }

    const authenticatedUser = await fetchCurrentUser(normalizedId);

    sessionStorage.setItem(SESSION_KEY, normalizedId);
    setUser(authenticatedUser);
  }

  // Clear the local session.
  async function logout() {
    sessionStorage.removeItem(SESSION_KEY);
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