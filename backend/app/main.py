<<<<<<< HEAD
from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pathlib import Path
=======
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10

from backend.app.secure_logging import SafeAccessLogMiddleware, install_secure_logging

install_secure_logging()

<<<<<<< HEAD
from sqlalchemy import text

from backend.app.cors import get_allowed_origins
from backend.app.database import get_db
=======
from backend.app.cors import get_allowed_origins
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
from backend.app.request_limits import RequestSizeLimitMiddleware, get_max_request_body_bytes
from backend.app.routers.equipment import router as equipment_router
from backend.app.routers.asset import router as asset_router
from backend.app.routers.checkout import router as checkout_router
from backend.app.routers.maintenance import router as maintenance_router
from backend.app.routers.inventory_audit import router as inventory_audit_router
from backend.app.routers.auth import router as auth_router
from backend.app.routers.operations import router as operations_router
from backend.app.routers.reports import router as reports_router
from backend.app.routers.scanners import router as scanners_router
from backend.app.routers.student_nfc import router as student_nfc_router


app = FastAPI(
    title="IoT Laboratory Inventory Management System",
    description="Backend API for managing laboratory equipment, borrowing, and inventory tracking.",
    version="0.1.0",
)

allowed_origins = get_allowed_origins()
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH"],
<<<<<<< HEAD
    allow_headers=["Authorization", "Content-Type", "X-Dev-User"],
)
app.add_middleware(RequestSizeLimitMiddleware, max_body_bytes=get_max_request_body_bytes(),
                   allowed_origins=allowed_origins, path_limits={"/device-scans": 2048, "/device-heartbeat": 256})
=======
    allow_headers=[
    "Authorization",
    "Content-Type",
    "X-Scan-Session-Token",
    "X-Dev-User",
],
)
app.add_middleware(RequestSizeLimitMiddleware, max_body_bytes=get_max_request_body_bytes(),
                   allowed_origins=allowed_origins, path_limits={"/device-scans": 2048})
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
app.add_middleware(SafeAccessLogMiddleware)

@app.get("/")
def root():
    return {
        "message": "IoT Laboratory Inventory Management System",
        "status": "running",
        "version": "0.1.0",
    }


@app.get("/health")
def health_check():
<<<<<<< HEAD
    """Liveness only: the API process is running."""
    return {"status": "healthy"}


@app.get("/health/ready", tags=["Health"])
def readiness_check(db=Depends(get_db)):
    """Readiness: API + PostgreSQL + installed scanner service.

    Used by the ESP32 before it enables scanning, and by the dashboard.
    It runs a real database query and confirms the scanner routines from the
    current migration exist and are executable by the application role.
    Errors are generic; no database details are exposed.
    """
    try:
        ok = db.execute(text("""SELECT
            to_regprocedure(current_schema()||'.scanner_heartbeat(uuid,text)') IS NOT NULL
            AND to_regprocedure(current_schema()||'.scanner_ingest(uuid,text,uuid,bigint,text)') IS NOT NULL
            AND has_function_privilege(current_schema()||'.scanner_ingest(uuid,text,uuid,bigint,text)','EXECUTE')""")).scalar()
    except Exception:
        db.rollback()
        return JSONResponse({"status": "unavailable", "database": "error", "scanner_service": "unknown"}, 503)
    if ok is not True:
        return JSONResponse({"status": "unavailable", "database": "ok", "scanner_service": "not_installed"}, 503)
    return {"status": "ready", "database": "ok", "scanner_service": "ok"}


=======
    return {"status": "healthy"}


>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
# Register equipment endpoints
app.include_router(equipment_router)
app.include_router(asset_router)
app.include_router(checkout_router)
app.include_router(maintenance_router)
app.include_router(inventory_audit_router)
app.include_router(auth_router)
app.include_router(operations_router)
app.include_router(reports_router)
app.include_router(scanners_router)
app.include_router(student_nfc_router)
<<<<<<< HEAD


# The staff dashboard (plain HTML/CSS/JS) is served by the API itself:
#   http://127.0.0.1:8000/dashboard/
# Same origin as the API, so no CORS configuration is needed for local use.
FRONTEND_DIR = Path(__file__).resolve().parents[2] / "frontend"
if FRONTEND_DIR.is_dir():
    @app.get("/dashboard", include_in_schema=False)
    def dashboard_redirect():
        return RedirectResponse("/dashboard/")

    app.mount("/dashboard", StaticFiles(directory=FRONTEND_DIR, html=True), name="dashboard")
=======
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
