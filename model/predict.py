import sys
import json
import pandas as pd
import joblib
from fuzzywuzzy import process
import os

# --- Load Model Artifacts ---
try:
    script_dir = os.path.dirname(__file__)
    model_path = os.path.join(script_dir, 'xgb_model_hybrid.pkl')
    preprocessor_path = os.path.join(script_dir, 'preprocessor_hybrid.pkl')
    label_encoder_path = os.path.join(script_dir, 'label_encoder_hybrid.pkl')
    full_dataset_path = os.path.join(script_dir, 'full_dataset.pkl')

    model = joblib.load(model_path)
    preprocessor = joblib.load(preprocessor_path)
    label_encoder = joblib.load(label_encoder_path)
    full_dataset = joblib.load(full_dataset_path)
except FileNotFoundError as e:
    error_message = {
        "error": f"Model artifact not found: {e.filename}. Please ensure all .pkl files are in the 'backend/model/' directory and accessible.",
        "details": f"Attempted to load from: {e.filename}"
    }
    print(json.dumps(error_message))
    sys.exit(1)

def predict_final_recall_hybrid(name, name_manufacturer, implanted, type_action):
    device_match = process.extractOne(name, full_dataset['name'].unique(), score_cutoff=90)
    manufacturer_match = process.extractOne(name_manufacturer, full_dataset['name_manufacturer'].unique(), score_cutoff=90)

    if device_match and manufacturer_match:
        historical_records = full_dataset[
            (full_dataset['name'] == device_match[0]) &
            (full_dataset['name_manufacturer'] == manufacturer_match[0])
        ]
        if not historical_records.empty:
            predicted_level_encoded = historical_records['final_recall_level'].mode()[0]
            predicted_level = label_encoder.inverse_transform([predicted_level_encoded])[0]
            failure_details = "; ".join([
                str(historical_records['action_summary'].iloc[0]),
                str(historical_records['risk_class'].iloc[0]),
                str(historical_records['classification'].iloc[0]),
                str(historical_records['status'].iloc[0]),
                str(historical_records['determined_cause'].iloc[0])
            ])
            return {
                "Predicted_Final_Recall_Level": int(predicted_level),
                "Reason": f"Historical match found for Device: '{device_match[0]}' and Manufacturer: '{manufacturer_match[0]}'.",
                "Action_Type": type_action,
                "Failure_Details": failure_details
            }

    input_data = pd.DataFrame({
        'name': [name],
        'name_manufacturer': [name_manufacturer],
        'implanted': [implanted],
        'type': [type_action]
    })

    expected_cols = ['name', 'name_manufacturer', 'implanted', 'type', 'action_summary', 'risk_class', 'classification', 'status', 'determined_cause']
    for col in expected_cols:
        if col not in input_data.columns:
            input_data[col] = 'Unknown'

    input_data = input_data[expected_cols]
    processed_input = preprocessor.transform(input_data)
    prediction_encoded = model.predict(processed_input)
    prediction = label_encoder.inverse_transform(prediction_encoded)

    return {
        "Predicted_Final_Recall_Level": int(prediction[0]),
        "Reason": "No close historical match found; predicted using XGBoost model.",
        "Action_Type": type_action,
        "Failure_Details": ""
    }

if __name__ == "__main__":
    try:
        input_json = sys.argv[1]
        input_args = json.loads(input_json)

        result = predict_final_recall_hybrid(
            name=input_args['device_name'],
            name_manufacturer=input_args['manufacturer_name'],
            implanted=input_args['implanted'],
            type_action=input_args['action_type']
        )
        print(json.dumps(result))
    except Exception as e:
        error_result = {"error": "An error occurred in the Python script.", "details": str(e)}
        print(json.dumps(error_result))
        sys.exit(1)
