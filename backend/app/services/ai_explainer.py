import os
import requests
from dotenv import load_dotenv
from pathlib import Path
from ..rag.chroma_store import rag_system

# Load environment variables
load_dotenv(Path(__file__).resolve().parents[2] / ".env")

OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")
OPENROUTER_MODEL = os.getenv("OPENROUTER_MODEL", "openrouter/free")


def build_fallback_explanation(transaction_details: dict, matched_rules: list) -> str:
    rules_str = ", ".join(matched_rules) if matched_rules else "No specific rules listed"
    amount = transaction_details.get("amount", "unknown")
    transaction_type = transaction_details.get("type", "unknown")
    source_account = transaction_details.get("nameOrig") or transaction_details.get("account_orig") or "unknown"
    destination_account = transaction_details.get("nameDest") or transaction_details.get("account_dest") or "unknown"

    return f"""Why this transaction was flagged:
This {transaction_type} transaction for ${amount} matched the following fraud rule(s): {rules_str}. These rules indicate behavior that may be consistent with unauthorized fund movement or account takeover activity.

Risk severity explanation:
The alert should be treated as high priority because the matched rules point to potentially abnormal transaction behavior. The source account is {source_account} and the destination account is {destination_account}, so both accounts should be reviewed before closing the case.

Recommended investigation steps:
1. Verify whether the source account holder authorized this transaction.
2. Review recent activity on both the source and destination accounts for similar transfers.
3. Check customer history, device/session details, and prior fraud indicators.
4. Escalate or freeze funds if the transaction cannot be validated quickly."""

# AI Explanation Generator
def generate_full_report(alert: dict):

    # Check API Key
    if not OPENROUTER_API_KEY:
        return "OpenRouter API key is missing. Please configure backend/.env"

    try:
        rules_str = alert.get("matched_rules", "None")

        # Retrieve related fraud policies using RAG
        query = f"""
        Fraud rules matched: {rules_str}
        Transaction type: {alert.get('transaction_type')}
        """

        policies = rag_system.retrieve_policies(query)

        policies_context = "\n\n".join(policies)

        # Create AI Prompt
        prompt = f"""
You are a senior banking fraud analyst.
Provide a very short, simple, and concise fraud investigation summary.

Alert Context:
- Transaction ID: {alert.get('transaction_id')}
- Amount: ${alert.get('amount')}
- Transaction Type: {alert.get('transaction_type')}
- Sender: {alert.get('account_orig')}
- Destination: {alert.get('account_dest')}
- Matched Behavioral Signals: {rules_str}
- AI Suspicion Type: {alert.get('suspicion_type')}
- AI Confidence: {alert.get('fraud_confidence')}%

Relevant Fraud Investigation Policies:
{policies_context}

Format your response in Markdown using these EXACT sections:
### Behavioral Reasoning
Briefly explain the suspicious behavior in 1-2 short sentences.

### Policy References
Quote the single most relevant policy in 1 sentence.

### Recommended Procedures
Provide 1-2 brief bullet points for immediate actions.

Keep the entire response extremely short and simple. NO lengthy descriptions.
"""

        # OpenRouter Headers
        headers = {
            "Authorization": f"Bearer {OPENROUTER_API_KEY}",
            "Content-Type": "application/json",
            "HTTP-Referer": "http://localhost:3000",
            "X-Title": "FraudGuard AI"
        }

        # OpenRouter Payload
        payload = {
            "model": OPENROUTER_MODEL,
            "messages": [
                {
                    "role": "system",
                    "content": "You are an expert SOC fraud analyst."
                },
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            "temperature": 0.5,
            "max_tokens": 800
        }

        # API Request
        response = requests.post(
            url="https://openrouter.ai/api/v1/chat/completions",
            headers=headers,
            json=payload,
            timeout=60
        )

        # Debug Logs
        print("STATUS CODE:", response.status_code)

        # Raise error if failed
        response.raise_for_status()

        # Parse Response
        result = response.json()

        ai_response = result["choices"][0]["message"]["content"]

        return ai_response

    except Exception as e:
        print("Failed to generate investigation report:", str(e))
        return f"Failed to generate investigation report: {str(e)}"
