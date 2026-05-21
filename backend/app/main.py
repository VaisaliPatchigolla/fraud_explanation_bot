from fastapi import FastAPI, Depends, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from pydantic import BaseModel
import json
import asyncio

from .database import models, database
from .websocket.manager import manager
from .services import streaming, ai_explainer

# Create DB tables
models.Base.metadata.create_all(bind=database.engine)

app = FastAPI(title="FraudGuard AI SOC Platform")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_event():
    asyncio.create_task(run_stream())

async def run_stream():
    db = database.SessionLocal()
    try:
        await streaming.stream_transactions(db, speed_seconds=5.0)
    finally:
        db.close()

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            data = await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)

@app.get("/api/alerts")
def get_alerts(db: Session = Depends(database.get_db), limit: int = 50, status: str = None, severity: str = None, min_confidence: float = None):
    query = db.query(models.Alert)
    if status:
        query = query.filter(models.Alert.status == status)
    if severity:
        query = query.filter(models.Alert.severity == severity)
    if min_confidence is not None:
        query = query.filter(models.Alert.fraud_confidence >= min_confidence)
    alerts = query.order_by(models.Alert.timestamp.desc()).limit(limit).all()
    return alerts

@app.get("/api/alerts/{alert_id}")
def get_alert_details(alert_id: int, db: Session = Depends(database.get_db)):
    alert = db.query(models.Alert).filter(models.Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    return alert

class StatusUpdate(BaseModel):
    status: str

@app.put("/api/alerts/{alert_id}/status")
def update_alert_status(alert_id: int, payload: StatusUpdate, db: Session = Depends(database.get_db)):
    alert = db.query(models.Alert).filter(models.Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    
    alert.status = payload.status
    db.commit()
    db.refresh(alert)
    
    # Log the action
    log = models.ActivityLog(message=f"Alert {alert_id} status changed to {payload.status}", log_type="status_change")
    db.add(log)
    db.commit()
    
    return {"message": "Status updated successfully", "alert": alert}

@app.post("/api/alerts/{alert_id}/full_report")
def generate_alert_report(alert_id: int, db: Session = Depends(database.get_db)):
    alert = db.query(models.Alert).filter(models.Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    
    # Generate full report if missing or errored
    if not alert.full_report or "Failed to generate" in alert.full_report:
        alert_dict = {
            "transaction_id": alert.transaction_id,
            "amount": alert.amount,
            "transaction_type": alert.transaction_type,
            "account_orig": alert.account_orig,
            "account_dest": alert.account_dest,
            "suspicion_type": alert.suspicion_type,
            "fraud_confidence": alert.fraud_confidence,
            "matched_rules": json.loads(alert.matched_rules) if alert.matched_rules else []
        }
        
        report = ai_explainer.generate_full_report(alert_dict)
        alert.full_report = report
        db.commit()
        db.refresh(alert)
        
    return {"full_report": alert.full_report}

class NotePayload(BaseModel):
    note: str

@app.post("/api/alerts/{alert_id}/notes")
def add_alert_note(alert_id: int, payload: NotePayload, db: Session = Depends(database.get_db)):
    alert = db.query(models.Alert).filter(models.Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    
    notes = json.loads(alert.analyst_notes) if alert.analyst_notes else []
    notes.append({"text": payload.note, "timestamp": str(models.datetime.utcnow())})
    alert.analyst_notes = json.dumps(notes)
    
    db.commit()
    db.refresh(alert)
    return {"notes": notes}

@app.get("/api/activity_logs")
def get_activity_logs(db: Session = Depends(database.get_db), limit: int = 50):
    logs = db.query(models.ActivityLog).order_by(models.ActivityLog.timestamp.desc()).limit(limit).all()
    return logs

@app.get("/api/stats")
def get_stats(db: Session = Depends(database.get_db)):
    total_alerts = db.query(models.Alert).count()
    critical = db.query(models.Alert).filter(models.Alert.severity == "Critical").count()
    high = db.query(models.Alert).filter(models.Alert.severity == "High").count()
    medium = db.query(models.Alert).filter(models.Alert.severity == "Medium").count()
    
    escalated = db.query(models.Alert).filter(models.Alert.status == "Escalated").count()
    fp = db.query(models.Alert).filter(models.Alert.status == "False Positive").count()
    
    # Calculate avg confidence
    all_alerts = db.query(models.Alert.fraud_confidence).all()
    avg_conf = sum(a[0] for a in all_alerts) / len(all_alerts) if all_alerts else 0
    
    return {
        "total": total_alerts,
        "critical": critical,
        "high": high,
        "medium": medium,
        "escalated": escalated,
        "false_positives": fp,
        "avg_confidence": round(avg_conf, 1)
    }
