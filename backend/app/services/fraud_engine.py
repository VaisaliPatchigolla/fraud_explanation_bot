import json

def detect_fraud(transaction: dict):
    """
    Evaluates a transaction using basic rules and returns a risk score, severity, and matched rules.
    Transaction expected fields: amount, type, oldbalanceOrg, newbalanceOrig, oldbalanceDest, newbalanceDest
    """
    matched_rules = []
    risk_score = 0.0

    amount = float(transaction.get('amount', 0))
    tx_type = transaction.get('type', '')

    # Rule 1: High value transfer
    if amount > 500000:
        matched_rules.append("Unusually high transaction amount")
        risk_score += 40

    # Rule 2: Suspicious Cash Out
    if tx_type == 'CASH_OUT' and amount > 200000:
        matched_rules.append("Suspicious cash-out activity")
        risk_score += 30

    # Rule 3: Complete Account Depletion
    old_balance_org = float(transaction.get('oldbalanceOrg', 0))
    new_balance_org = float(transaction.get('newbalanceOrig', 0))
    if old_balance_org > 0 and new_balance_org == 0 and amount == old_balance_org:
        matched_rules.append("Complete account depletion")
        risk_score += 50

    # Rule 4: Transfer to new account (zero initial balance)
    old_balance_dest = float(transaction.get('oldbalanceDest', 0))
    if tx_type == 'TRANSFER' and old_balance_dest == 0 and amount > 100000:
        matched_rules.append("Large transfer to zero-balance account")
        risk_score += 25
        
    # Rule 5: isFraud flag from dataset directly (for simulation purposes)
    is_fraud = int(transaction.get('isFraud', 0))
    if is_fraud == 1:
        matched_rules.append("Historical Fraud Pattern Matched")
        risk_score += 60

    risk_score = min(risk_score, 100.0)

    if risk_score >= 80:
        severity = "Critical"
    elif risk_score >= 60:
        severity = "High"
    elif risk_score >= 30:
        severity = "Medium"
    elif risk_score > 0:
        severity = "Low"
    else:
        severity = "None"

    return risk_score, severity, matched_rules
