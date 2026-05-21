import pandas as pd
import asyncio
import os
import json
from datetime import datetime
from sqlalchemy.orm import Session
from ..websocket.manager import manager
from .fraud_engine import detect_fraud
from ..database.models import Alert, ActivityLog

# We will read fraud_dataset.csv if it exists, otherwise use a dummy generator
DATASET_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__)))), "fraud_dataset.csv")

async def stream_transactions(db: Session, speed_seconds: float = 3.0):
    if not os.path.exists(DATASET_PATH):
        print(f"Warning: Dataset not found at {DATASET_PATH}. Using mock data generator.")
        return await stream_mock_transactions(db, speed_seconds)

    print(f"Found dataset at {DATASET_PATH}. Starting stream...")
    try:
        chunksize = 100
        for chunk in pd.read_csv(DATASET_PATH, chunksize=chunksize):
            for _, row in chunk.iterrows():
                transaction = row.to_dict()
                
                # Analyze fraud behaviorally
                result = detect_fraud(transaction, db)
                risk_score = result['risk_score']
                
                if risk_score > 30: # Alert for Medium and above
                    alert = Alert(
                        transaction_id=str(transaction.get('nameOrig', f"TXN-{int(datetime.utcnow().timestamp())}")),
                        amount=float(transaction.get('amount', 0)),
                        account_orig=str(transaction.get('nameOrig', 'Unknown')),
                        account_dest=str(transaction.get('nameDest', 'Unknown')),
                        transaction_type=str(transaction.get('type', 'Unknown')),
                        risk_score=risk_score,
                        fraud_confidence=result['fraud_confidence'],
                        severity=result['severity'],
                        matched_rules=json.dumps(result['matched_rules']),
                        suspicion_type=result['suspicion_type'],
                        urgency=result['urgency'],
                        recommended_action=result['recommended_action']
                    )
                    db.add(alert)
                    db.commit()
                    db.refresh(alert)
                    
                    # Create SOC Activity Log
                    log = ActivityLog(
                        message=f"{result['severity']} alert generated: {result['suspicion_type']}",
                        log_type="alert"
                    )
                    db.add(log)
                    db.commit()
                    
                    await manager.broadcast({
                        "type": "NEW_ALERT",
                        "data": {
                            "id": alert.id,
                            "transaction_id": alert.transaction_id,
                            "amount": alert.amount,
                            "risk_score": alert.risk_score,
                            "fraud_confidence": alert.fraud_confidence,
                            "severity": alert.severity,
                            "suspicion_type": alert.suspicion_type,
                            "timestamp": alert.timestamp.isoformat(),
                            "status": alert.status
                        }
                    })
                    
                    await manager.broadcast({
                        "type": "NEW_LOG",
                        "data": {
                            "message": log.message,
                            "log_type": log.log_type,
                            "timestamp": log.timestamp.isoformat()
                        }
                    })
                    
                    # Pause for 8 seconds when a fraud is detected so the dashboard is readable
                    await asyncio.sleep(8.0)
                else:
                    # Zip through normal non-fraud transactions quickly
                    await asyncio.sleep(0.01)
    except Exception as e:
        print(f"Error streaming transactions: {e}")

async def stream_mock_transactions(db: Session, speed_seconds: float):
    import random
    types = ['TRANSFER', 'CASH_OUT', 'PAYMENT', 'CASH_IN', 'DEBIT']
    
    while True:
        amount = random.uniform(10, 800000)
        is_fraud = 1 if random.random() < 0.15 else 0
        
        # occasionally enforce high risk
        if random.random() < 0.1:
            amount = random.uniform(500000, 1000000)
            
        transaction = {
            "amount": amount,
            "type": random.choice(types),
            "oldbalanceOrg": random.uniform(0, 1000000),
            "newbalanceOrig": 0 if amount > 200000 else random.uniform(0, 500000),
            "oldbalanceDest": 0 if random.random() < 0.3 else random.uniform(0, 10000),
            "newbalanceDest": random.uniform(0, 10000) + amount,
            "nameOrig": f"C{random.randint(10000, 99999)}",
            "nameDest": f"C{random.randint(10000, 99999)}",
            "isFraud": is_fraud
        }
        
        result = detect_fraud(transaction, db)
        risk_score = result['risk_score']
        
        if risk_score > 30:
            alert = Alert(
                transaction_id=transaction['nameOrig'],
                amount=transaction['amount'],
                account_orig=transaction['nameOrig'],
                account_dest=transaction['nameDest'],
                transaction_type=transaction['type'],
                risk_score=risk_score,
                fraud_confidence=result['fraud_confidence'],
                severity=result['severity'],
                matched_rules=json.dumps(result['matched_rules']),
                suspicion_type=result['suspicion_type'],
                urgency=result['urgency'],
                recommended_action=result['recommended_action']
            )
            db.add(alert)
            db.commit()
            db.refresh(alert)
            
            # Create SOC Activity Log
            log = ActivityLog(
                message=f"{result['severity']} alert generated: {result['suspicion_type']}",
                log_type="alert"
            )
            db.add(log)
            db.commit()
            
            await manager.broadcast({
                "type": "NEW_ALERT",
                "data": {
                    "id": alert.id,
                    "transaction_id": alert.transaction_id,
                    "amount": alert.amount,
                    "risk_score": alert.risk_score,
                    "fraud_confidence": alert.fraud_confidence,
                    "severity": alert.severity,
                    "suspicion_type": alert.suspicion_type,
                    "timestamp": alert.timestamp.isoformat(),
                    "status": alert.status
                }
            })
            
            await manager.broadcast({
                "type": "NEW_LOG",
                "data": {
                    "message": log.message,
                    "log_type": log.log_type,
                    "timestamp": log.timestamp.isoformat()
                }
            })
            
        await asyncio.sleep(speed_seconds)
