from fastapi import FastAPI, Depends, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List
import json
import asyncio

from .database import models, database
from .websocket.manager import manager
from .services import streaming, ai_explainer

# Create DB tables
models.Base.metadata.create_all(bind=database.engine)

app = FastAPI(title="Fraud Monitoring System")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Startup event to start the streaming task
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
def get_alerts(db: Session = Depends(database.get_db), limit: int = 50):
    alerts = db.query(models.Alert).order_by(models.Alert.timestamp.desc()).limit(limit).all()
    return alerts

@app.get("/api/alerts/{alert_id}")
def get_alert_details(alert_id: int, db: Session = Depends(database.get_db)):
    alert = db.query(models.Alert).filter(models.Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    
    # Generate explanation if not already present, or if previous attempt was an error
    if not alert.ai_explanation or "Error" in alert.ai_explanation or "Failed" in alert.ai_explanation:
        transaction_details = {
            "amount": alert.amount,
            "type": alert.transaction_type,
            "account_orig": alert.account_orig,
            "account_dest": alert.account_dest,
        }
        matched_rules = json.loads(alert.matched_rules)
        explanation = ai_explainer.generate_explanation(transaction_details, matched_rules)
        
        alert.ai_explanation = explanation
        db.commit()
        db.refresh(alert)
        
    return alert

@app.put("/api/alerts/{alert_id}/status")
def update_alert_status(alert_id: int, status: str, db: Session = Depends(database.get_db)):
    alert = db.query(models.Alert).filter(models.Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    
    alert.status = status
    db.commit()
    db.refresh(alert)
    return {"message": "Status updated successfully", "alert": alert}

@app.get("/api/stats")
def get_stats(db: Session = Depends(database.get_db)):
    total_alerts = db.query(models.Alert).count()
    critical = db.query(models.Alert).filter(models.Alert.severity == "Critical").count()
    high = db.query(models.Alert).filter(models.Alert.severity == "High").count()
    medium = db.query(models.Alert).filter(models.Alert.severity == "Medium").count()
    low = db.query(models.Alert).filter(models.Alert.severity == "Low").count()
    
    return {
        "total": total_alerts,
        "critical": critical,
        "high": high,
        "medium": medium,
        "low": low
    }
