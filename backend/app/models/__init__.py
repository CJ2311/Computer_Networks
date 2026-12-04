from .equipment import Equipment, EquipmentAsset, EquipmentStock
from .user import User, UserRole
from backend.app.models.checkout import EquipmentCheckout
from .maintenance import MaintenanceEvent, MaintenanceRequest
from .metadata_audit import MetadataAuditEvent
from .inventory_audit import (
    InventoryAudit, InventoryAuditExpectedAsset, InventoryAuditScan, InventoryAuditDiscrepancy,
)

__all__ = [
    "Equipment",
    "EquipmentAsset",
    "EquipmentStock",
    "User",
    "UserRole",
    "EquipmentCheckout",
    "MaintenanceRequest",
    "MaintenanceEvent",
    "MetadataAuditEvent",
    "InventoryAudit",
    "InventoryAuditExpectedAsset",
    "InventoryAuditScan",
    "InventoryAuditDiscrepancy",
]

from .operations import ExternalIdentity, EquipmentLoanPolicy, LoanDestination, QuantityLoan, StockLedger, OverdueReminder
from .missing_equipment import MissingEquipmentIncident, MissingEquipmentEvent
<<<<<<< HEAD
from .scanners import EquipmentScanner, ScannerScanLog
=======
from .scanners import EquipmentScanner, ScannerScanEvent
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
from .student_nfc import StudentNFCCard

__all__ += [
    "ExternalIdentity",
    "EquipmentLoanPolicy",
    "LoanDestination",
    "QuantityLoan",
    "StockLedger",
    "OverdueReminder",
    "MissingEquipmentIncident",
    "MissingEquipmentEvent",
    "EquipmentScanner",
<<<<<<< HEAD
    "ScannerScanLog",
=======
    "ScannerScanEvent",
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
    "StudentNFCCard",
]
