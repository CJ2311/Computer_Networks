import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import { AuthProvider } from "./auth/AuthContext";
import { InventoryProvider } from "./context/InventoryContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Layout from "./components/Layout";

import Dashboard from "./pages/Dashboard";
import EquipmentInventory from "./pages/EquipmentInventory";
import EquipmentRegistration from "./pages/EquipmentRegistration";
import BorrowingReturns from "./pages/BorrowingReturns";
import MaintenanceManagement from "./pages/MaintenanceManagement";
import RFIDMonitoring from "./pages/RFIDMonitoring";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <InventoryProvider>
          <Routes>
            <Route path="/login" element={<Login />} />

            <Route
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="/inventory" element={<EquipmentInventory />} />
              <Route path="/register" element={<EquipmentRegistration />} />
              <Route path="/borrowing" element={<BorrowingReturns />} />
              <Route path="/maintenance" element={<MaintenanceManagement />} />
              <Route path="/rfid" element={<RFIDMonitoring />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </InventoryProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
