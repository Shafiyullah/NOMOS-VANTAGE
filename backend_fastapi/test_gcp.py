import os
from google.cloud import firestore
from datetime import datetime, timezone

# 1. Point to your God Mode key
os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = "./gcp-service-account.json"

# 2. Hardcode your exact Project ID and Database ID
PROJECT_ID = "nomos-vantage"
DATABASE_NAME = "nomos-god"

def run_gcp_test():
    print(f"Connecting to Project: {PROJECT_ID} | Database: {DATABASE_NAME}...")
    try:
        # 3. Force the client to use these exact details
        db = firestore.Client(project=PROJECT_ID, database=DATABASE_NAME)
        
        # 4. Write the test document
        doc_ref = db.collection("nomos_interventions").document()
        doc_ref.set({
            "timestamp": datetime.now(timezone.utc),
            "action_blocked": "TEST_AWS_S3_BUCKET",
            "z3_formal_proof": "Violation <=> is_test AND is_success",
            "status": "REVERT_COMPLETE"
        })
        print(f"✅ SUCCESS! Data securely transmitted to Google Cloud.")
        print(f"📄 Document ID: {doc_ref.id}")
        
    except Exception as e:
        print(f"❌ FAILED. Error details: {e}")

if __name__ == "__main__":
    run_gcp_test()