from sqlalchemy import Column, Integer, String, Float, DateTime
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
    risk_score = Column(Float)
    severity = Column(String)
    matched_rules = Column(String) # JSON string
    timestamp = Column(DateTime, default=datetime.utcnow)
    status = Column(String, default="Open") # Open, Investigated, False Positive, Closed
    ai_explanation = Column(String, nullable=True)
