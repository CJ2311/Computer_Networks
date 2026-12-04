import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  initialEquipment,
  initialLoans,
  initialMaintenance,
  type Equipment,
} from "../data/mockData";

import { equipmentAPI, assetAPI } from "../services/api";

export interface Loan {
  id: string;
  itemId: string;
  item: string;
  borrower: string;
  roll: string;
  quantity: number;
  issued: string;
  due: string;
  returned?: string;
  status: "Issued" | "Overdue" | "Returned";
}

export type MaintenancePriority = "Low" | "Medium" | "High" | "Critical";
export type MaintenanceStatus = "Pending" | "In Progress" | "Completed";

export interface MaintenanceRequest {
  id: string;
  itemId: string;
  item: string;
  issue: string;
  reported: string;
  priority: MaintenancePriority;
  status: MaintenanceStatus;
}

interface InventoryContextType {
  equipment: Equipment[];
  loans: Loan[];
  maintenanceRequests: MaintenanceRequest[];

  loading: boolean;
  error: string | null;
  refreshEquipment: () => Promise<void>;

  addEquipment: (item: Omit<Equipment, "id" | "status">) => void;
  updateEquipment: (
    id: string,
    changes: Partial<Omit<Equipment, "id">>
  ) => void;
  deleteEquipment: (id: string) => void;

  issueEquipment: (data: {
    itemId: string;
    borrower: string;
    roll: string;
    quantity: number;
    due: string;
  }) => void;

  returnEquipment: (loanId: string) => void;

  addMaintenanceRequest: (data: {
    itemId: string;
    issue: string;
    priority: MaintenancePriority;
  }) => void;

  updateMaintenanceStatus: (
    id: string,
    status: MaintenanceStatus
  ) => void;
}

const LOANS_KEY = "cn_demo_loans";
const MAINTENANCE_KEY = "cn_demo_maintenance";

const InventoryContext = createContext<InventoryContextType | undefined>(
  undefined
);

function getTodayISO() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getActiveQuantity(loans: Loan[], itemId: string) {
  return loans
    .filter((loan) => loan.itemId === itemId && loan.status !== "Returned")
    .reduce((sum, loan) => sum + loan.quantity, 0);
}

export function InventoryProvider({ children }: { children: ReactNode }) {
  // Equipment is now loaded from the backend.
  const [equipment, setEquipment] = useState<Equipment[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Existing demo loan data is temporarily preserved.
  const [loans, setLoans] = useState<Loan[]>(() => {
    try {
      const saved = localStorage.getItem(LOANS_KEY);

      if (saved) return JSON.parse(saved);

      return initialLoans.map((loan) => {
        const item = initialEquipment.find((x) => x.name === loan.item);

        const underMaintenance = item?.status === "Maintenance";

        return {
          ...loan,
          itemId: item?.id || "",
          quantity: 1,
          status: underMaintenance
            ? ("Returned" as const)
            : loan.status === "Overdue"
              ? ("Overdue" as const)
              : ("Issued" as const),
          ...(underMaintenance ? { returned: getTodayISO() } : {}),
        };
      });
    } catch {
      return [];
    }
  });

  // Existing demo maintenance data is temporarily preserved.
  const [maintenanceRequests, setMaintenanceRequests] =
    useState<MaintenanceRequest[]>(() => {
      try {
        const saved = localStorage.getItem(MAINTENANCE_KEY);

        if (saved) return JSON.parse(saved);

        return initialMaintenance.map((request) => {
          const item = initialEquipment.find((x) => x.name === request.item);

          return {
            ...request,
            itemId: item?.id || "",
            priority: request.priority as MaintenancePriority,
            status: request.status as MaintenanceStatus,
          };
        });
      } catch {
        return [];
      }
    });

  // Fetch actual equipment and stock information from FastAPI.

async function refreshEquipment() {
  try {
    setLoading(true);
    setError(null);

    const backendEquipment = await equipmentAPI.getAll();

    // Fetch registered individual assets once.
    const backendAssets = await assetAPI.getAll();

    const equipmentWithStock = await Promise.all(
      backendEquipment.map(async (item) => {
        let quantity = 0;

        if (item.tracking_type === "INDIVIDUAL") {
          // Count all registered assets, regardless of availability.
          quantity = backendAssets.filter(
            (asset) => asset.equipment_id === item.id
          ).length;
        } else if (item.tracking_type === "QUANTITY") {
          try {
            const stock = await equipmentAPI.getStock(item.id);
            quantity = stock.quantity;
          } catch (stockError) {
            console.error(
              `Could not fetch stock for ${item.name}:`,
              stockError
            );
          }
        }

        return {
          id: item.id,
          name: item.name,
          category: item.category,
          rfid: "",
          location: item.default_location,
          status: "Available" as const,
          quantity,
        };
      })
    );

    setEquipment(equipmentWithStock);
  } catch (err) {
    console.error("Failed to fetch equipment:", err);

    setError(
      err instanceof Error
        ? err.message
        : "Unable to connect to the backend."
    );
  } finally {
    setLoading(false);
  }
}

  // Load equipment when the provider starts.
  useEffect(() => {
    void refreshEquipment();
  }, []);

  // Persist demo loans and maintenance locally for now.
  useEffect(() => {
    localStorage.setItem(LOANS_KEY, JSON.stringify(loans));
  }, [loans]);

  useEffect(() => {
    localStorage.setItem(
      MAINTENANCE_KEY,
      JSON.stringify(maintenanceRequests)
    );
  }, [maintenanceRequests]);

  // Add equipment locally for now.
  // This will be connected to POST /equipment in a later step.
  function addEquipment(item: Omit<Equipment, "id" | "status">) {
    const newItem: Equipment = {
      ...item,
      id: `EQ-${Date.now()}`,
      status: "Available",
    };

    setEquipment((current) => [...current, newItem]);
  }

  // Update equipment locally for now.
  // This will later use PATCH /equipment/{id}.
  function updateEquipment(
    id: string,
    changes: Partial<Omit<Equipment, "id">>
  ) {
    const currentItem = equipment.find((item) => item.id === id);

    if (!currentItem) throw new Error("Equipment not found.");

    if (
      changes.quantity !== undefined &&
      changes.quantity < getActiveQuantity(loans, id)
    ) {
      throw new Error(
        "Quantity cannot be lower than the number of units currently borrowed."
      );
    }

    setEquipment((current) =>
      current.map((item) =>
        item.id === id ? { ...item, ...changes } : item
      )
    );
  }

  // Delete is still local-only.
  // The backend currently does not expose a DELETE equipment endpoint.
  function deleteEquipment(id: string) {
    const hasActiveLoan = loans.some(
      (loan) => loan.itemId === id && loan.status !== "Returned"
    );

    const hasActiveMaintenance = maintenanceRequests.some(
      (request) =>
        request.itemId === id && request.status !== "Completed"
    );

    if (hasActiveLoan || hasActiveMaintenance) {
      throw new Error(
        "Cannot delete equipment with an active loan or maintenance request."
      );
    }

    setEquipment((current) =>
      current.filter((item) => item.id !== id)
    );
  }

  function issueEquipment(data: {
    itemId: string;
    borrower: string;
    roll: string;
    quantity: number;
    due: string;
  }) {
    const item = equipment.find((x) => x.id === data.itemId);

    if (!item) throw new Error("Equipment not found.");

    const underMaintenance =
      item.status === "Maintenance" ||
      maintenanceRequests.some(
        (request) =>
          request.itemId === item.id &&
          request.status !== "Completed"
      );

    if (underMaintenance) {
      throw new Error("Equipment is currently under maintenance.");
    }

    if (!data.borrower.trim() || !data.roll.trim()) {
      throw new Error("Enter student name and roll number.");
    }

    if (!Number.isInteger(data.quantity) || data.quantity < 1) {
      throw new Error("Enter a valid borrowing quantity.");
    }

    const activeQuantity = getActiveQuantity(loans, item.id);
    const availableQuantity = item.quantity - activeQuantity;

    if (data.quantity > availableQuantity) {
      throw new Error(
        `Only ${Math.max(0, availableQuantity)} unit(s) are available.`
      );
    }

    if (!data.due || data.due < getTodayISO()) {
      throw new Error("Due date must be today or later.");
    }

    const newLoan: Loan = {
      id: `TX-${Date.now()}`,
      itemId: item.id,
      item: item.name,
      borrower: data.borrower.trim(),
      roll: data.roll.trim(),
      quantity: data.quantity,
      issued: getTodayISO(),
      due: data.due,
      status: "Issued",
    };

    const newActiveQuantity = activeQuantity + data.quantity;

    setLoans((current) => [newLoan, ...current]);

    setEquipment((current) =>
      current.map((x) =>
        x.id === item.id
          ? {
              ...x,
              status:
                newActiveQuantity >= x.quantity
                  ? "Borrowed"
                  : "Available",
            }
          : x
      )
    );
  }

  function returnEquipment(loanId: string) {
    const loan = loans.find((x) => x.id === loanId);

    if (!loan || loan.status === "Returned") {
      throw new Error("Active borrowing record not found.");
    }

    const remainingQuantity =
      getActiveQuantity(loans, loan.itemId) - loan.quantity;

    setLoans((current) =>
      current.map((x) =>
        x.id === loanId
          ? {
              ...x,
              status: "Returned",
              returned: getTodayISO(),
            }
          : x
      )
    );

    const item = equipment.find((x) => x.id === loan.itemId);

    const hasActiveMaintenance = maintenanceRequests.some(
      (request) =>
        request.itemId === loan.itemId &&
        request.status !== "Completed"
    );

    if (item && !hasActiveMaintenance) {
      setEquipment((current) =>
        current.map((x) =>
          x.id === loan.itemId
            ? {
                ...x,
                status:
                  remainingQuantity >= x.quantity
                    ? "Borrowed"
                    : "Available",
              }
            : x
        )
      );
    }
  }

  function addMaintenanceRequest(data: {
    itemId: string;
    issue: string;
    priority: MaintenancePriority;
  }) {
    const item = equipment.find((x) => x.id === data.itemId);

    if (!item) throw new Error("Select valid equipment.");

    if (getActiveQuantity(loans, item.id) > 0) {
      throw new Error(
        "This equipment has active borrowing transactions. Record all returns before sending it for maintenance."
      );
    }

    const existingRequest = maintenanceRequests.some(
      (request) =>
        request.itemId === item.id &&
        request.status !== "Completed"
    );

    if (existingRequest) {
      throw new Error(
        "This equipment already has an active maintenance request."
      );
    }

    if (!data.issue.trim()) {
      throw new Error("Enter an issue description.");
    }

    const request: MaintenanceRequest = {
      id: `M-${Date.now()}`,
      itemId: item.id,
      item: item.name,
      issue: data.issue.trim(),
      reported: new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      priority: data.priority,
      status: "Pending",
    };

    setMaintenanceRequests((current) => [request, ...current]);

    setEquipment((current) =>
      current.map((x) =>
        x.id === item.id
          ? { ...x, status: "Maintenance" }
          : x
      )
    );
  }

  function updateMaintenanceStatus(
    id: string,
    status: MaintenanceStatus
  ) {
    const request = maintenanceRequests.find((x) => x.id === id);

    if (!request) throw new Error("Maintenance request not found.");

    if (
      status !== "Completed" &&
      getActiveQuantity(loans, request.itemId) > 0
    ) {
      throw new Error(
        "Return all borrowed units before reopening maintenance."
      );
    }

    setMaintenanceRequests((current) =>
      current.map((x) => (x.id === id ? { ...x, status } : x))
    );

    const anotherActiveRequest = maintenanceRequests.some(
      (x) =>
        x.itemId === request.itemId &&
        x.id !== id &&
        x.status !== "Completed"
    );

    if (status !== "Completed" || anotherActiveRequest) {
      setEquipment((current) =>
        current.map((x) =>
          x.id === request.itemId
            ? { ...x, status: "Maintenance" }
            : x
        )
      );

      return;
    }

    const item = equipment.find((x) => x.id === request.itemId);
    const activeQuantity = getActiveQuantity(loans, request.itemId);

    setEquipment((current) =>
      current.map((x) =>
        x.id === request.itemId
          ? {
              ...x,
              status:
                item && activeQuantity >= item.quantity
                  ? "Borrowed"
                  : "Available",
            }
          : x
      )
    );
  }

  return (
    <InventoryContext.Provider
      value={{
        equipment,
        loans,
        maintenanceRequests,
        loading,
        error,
        refreshEquipment,
        addEquipment,
        updateEquipment,
        deleteEquipment,
        issueEquipment,
        returnEquipment,
        addMaintenanceRequest,
        updateMaintenanceStatus,
      }}
    >
      {children}
    </InventoryContext.Provider>
  );
}

export function useInventory() {
  const context = useContext(InventoryContext);

  if (!context) {
    throw new Error("useInventory must be used inside InventoryProvider");
  }

  return context;
}