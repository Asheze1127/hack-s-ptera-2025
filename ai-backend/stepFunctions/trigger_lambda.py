import json
import boto3
import os
import base64

sfn = boto3.client('stepfunctions')
SM_ARN = os.environ['STATE_MACHINE_ARN']

def lambda_handler(event, context):
    print("DEBUG: Full Event:", json.dumps(event))
    
    try:
        body = ""
        if 'body' in event:
            if event.get('isBase64Encoded', False):
                body = base64.b64decode(event['body']).decode('utf-8')
            else:
                body = event['body']
        
        print("DEBUG: Extracted Body:", body)
        
        # Validate body is not empty
        if not body:
            print("ERROR: Body is empty")
            return {
                'statusCode': 400,
                'body': json.dumps({"error": "Request body is empty"})
            }

        # Start SFN execution
        response = sfn.start_execution(
            stateMachineArn=SM_ARN,
            input=body  # Pass the raw JSON string from body directly to Step Functions
        )
        
        return {
            'statusCode': 200,
            'body': json.dumps({
                "executionArn": response['executionArn'],
                "startDate": response['startDate'].timestamp()
            })
        }
        
    except Exception as e:
        print("ERROR:", str(e))
        return {
            'statusCode': 500,
            'body': json.dumps({"error": str(e)})
        }
