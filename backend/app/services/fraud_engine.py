import json
from sqlalchemy.orm import Session
from ..database import models

def detect_fraud(transaction: dict, db: Session):
    """
    Evaluates a transaction using behavioral signals and returns AI confidence context.
    """
    matched_rules = []
    risk_score = 0.0

    amount = float(transaction.get('amount', 0))
    tx_type = transaction.get('type', '')
    account_orig = transaction.get('nameOrig', '')
    account_dest = transaction.get('nameDest', '')

    # Behavioral Signals (not definitive rules)
    if amount > 500000:
        matched_rules.append("Unusually high transaction amount")
        risk_score += 20

    if tx_type == 'CASH_OUT' and amount > 200000:
        matched_rules.append("Suspicious cash-out activity")
        risk_score += 25

    old_balance_org = float(transaction.get('oldbalanceOrg', 0))
    new_balance_org = float(transaction.get('newbalanceOrig', 0))
    if old_balance_org > 0 and new_balance_org == 0 and amount == old_balance_org:
        matched_rules.append("Rapid balance depletion detected")
        risk_score += 35

    old_balance_dest = float(transaction.get('oldbalanceDest', 0))
    if tx_type == 'TRANSFER' and old_balance_dest == 0 and amount > 100000:
        matched_rules.append("Transfer to zero-balance destination")
        risk_score += 20

    # Historical Investigation Center Simulation
    # 1. Has the sender triggered alerts before?
    sender_alerts = db.query(models.Alert).filter(models.Alert.account_orig == account_orig).count()
    if sender_alerts > 0:
        matched_rules.append("Repeated sender activity")
        risk_score += 15

    # 2. Is this destination historically suspicious?
    dest_alerts = db.query(models.Alert).filter(models.Alert.account_dest == account_dest).count()
    if dest_alerts > 0:
        matched_rules.append("Repeated suspicious destination")
        risk_score += 25

    # 3. Simulate AI feedback learning (check if previously escalated or false positive)
    dest_escalated = db.query(models.Alert).filter(
        models.Alert.account_dest == account_dest,
        models.Alert.status == "Escalated"
    ).count()
    if dest_escalated > 0:
        matched_rules.append("Historical fraud correlation identified")
        risk_score += 30

    dest_fp = db.query(models.Alert).filter(
        models.Alert.account_dest == account_dest,
        models.Alert.status == "False Positive"
    ).count()
    if dest_fp > 0:
        # AI learns: reduce risk score
        risk_score -= 20

    # DO NOT use isFraud=1 directly for generating risk score anymore!
    # Instead, we are using purely behavioral indicators.

    risk_score = max(0.0, min(risk_score, 100.0))

    # Derive AI Behavioral Context
    fraud_confidence = risk_score
    suspicion_type = "Unusual Activity"
    urgency = "Standard Review"
    recommended_action = "Review Details"
    severity = "Low"

    if risk_score >= 80:
        severity = "Critical"
        suspicion_type = "Coordinated Laundering Pattern" if "Repeated suspicious destination" in matched_rules else "High-Risk Account Takeover"
        urgency = "Immediate Escalation"
        recommended_action = "Freeze Accounts & Escalate"
    elif risk_score >= 60:
        severity = "High"
        suspicion_type = "Suspicious Cash Out Sequence" if tx_type == 'CASH_OUT' else "Anomalous Transfer"
        urgency = "Priority Investigation"
        recommended_action = "Verify Identity & Intent"
    elif risk_score >= 30:
        severity = "Medium"
        suspicion_type = "Unusual Volume"
        urgency = "Standard Review"
        recommended_action = "Monitor Account"

    return {
        "risk_score": risk_score,
        "fraud_confidence": fraud_confidence,
        "severity": severity,
        "matched_rules": matched_rules,
        "suspicion_type": suspicion_type,
        "urgency": urgency,
        "recommended_action": recommended_action
    }
