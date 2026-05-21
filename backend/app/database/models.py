from sqlalchemy import Column, Integer, String, Float, DateTime, Text
from .database import Base
from datetime import datetime

class Alert(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    transaction_id = Column(String, index=True)
    amount = Column(Float)
    account_orig = Column(String)
    account_dest = Column(String)
    transaction_type = Column(String)
    
    # Behavioral and AI Context
    risk_score = Column(Float)
    fraud_confidence = Column(Float, default=0.0)
    severity = Column(String)
    matched_rules = Column(String) # JSON string of behavioral signals
    suspicion_type = Column(String)
    urgency = Column(String)
    recommended_action = Column(String)
    
    timestamp = Column(DateTime, default=datetime.utcnow)
    status = Column(String, default="Open") # Open, Investigating, Escalated, Investigated, False Positive, Archived
    
    # Reports and Notes
    ai_explanation = Column(Text, nullable=True) # Level 1 Summary
    full_report = Column(Text, nullable=True) # Level 2 Detailed AI Report
    analyst_notes = Column(Text, nullable=True) # JSON array of notes

class ActivityLog(Base):
    __tablename__ = "activity_logs"
    
    id = Column(Integer, primary_key=True, index=True)
    message = Column(String)
    log_type = Column(String) # alert, escalation, positive, info
    timestamp = Column(DateTime, default=datetime.utcnow)
