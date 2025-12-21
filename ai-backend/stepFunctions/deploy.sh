#!/bin/bash

# AWS Step Functions デプロイスクリプト
# 変顔分析パイプライン

set -e
set -x

AWS_REGION="ap-northeast-1"
STATE_MACHINE_NAME="henngao-analysis-pipeline"
AWS_ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)

echo "=== AWS Step Functions デプロイ ==="
echo "AWS Account ID: $AWS_ACCOUNT_ID"
echo "Region: $AWS_REGION"
echo "State Machine Name: $STATE_MACHINE_NAME"
echo ""

# 1. IAMロールを作成（State Machine実行用）
ROLE_NAME="henngao-step-functions-role"
ROLE_ARN=$(aws iam get-role --role-name $ROLE_NAME --query 'Role.Arn' --output text 2>/dev/null || echo "")

if [ -z "$ROLE_ARN" ]; then
    echo "📋 1. IAMロールを作成中..."
    
    # 信頼ポリシー
    cat > trust-policy.json <<EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Service": "states.amazonaws.com"
      },
      "Action": "sts:AssumeRole"
    }
  ]
}
EOF
    
    ROLE_ARN=$(aws iam create-role \
        --role-name $ROLE_NAME \
        --assume-role-policy-document file://trust-policy.json \
        --query 'Role.Arn' \
        --output text)
    
    # Lambda実行権限をアタッチ
    aws iam attach-role-policy \
        --role-name $ROLE_NAME \
        --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaRole
    
    rm trust-policy.json
    
    echo "   ⏳ ロールの反映を待機中（10秒）..."
    sleep 10
    
    echo "   ✅ IAMロールを作成しました"
else
    echo "   ✅ IAMロールは既に存在します"
fi

# 2. State Machine定義を更新（Lambda ARNを埋め込む）
echo ""
echo "📝 2. State Machine定義を準備中..."

cp state-machine.json state-machine-deployed.json

echo "   ✅ State Machine定義を準備しました"

# 3. State Machineを作成または更新
echo ""
echo "⚙️  3. State Machineを作成中..."

STATE_MACHINE_ARN=$(aws stepfunctions list-state-machines --region $AWS_REGION --query "stateMachines[?name=='$STATE_MACHINE_NAME'].stateMachineArn" --output text)

if [ -z "$STATE_MACHINE_ARN" ]; then
    # 新規作成
    STATE_MACHINE_ARN=$(aws stepfunctions create-state-machine \
        --name $STATE_MACHINE_NAME \
        --definition file://state-machine-deployed.json \
        --role-arn $ROLE_ARN \
        --region $AWS_REGION \
        --query 'stateMachineArn' \
        --output text)
    
    echo "   ✅ State Machineを作成しました"
else
    # 更新
    aws stepfunctions update-state-machine \
        --state-machine-arn $STATE_MACHINE_ARN \
        --definition file://state-machine-deployed.json \
        --role-arn $ROLE_ARN \
        --region $AWS_REGION
    
    echo "   ✅ State Machineを更新しました"
fi

echo ""
echo "   State Machine ARN: $STATE_MACHINE_ARN"

# 4. API Gatewayを作成
echo ""
echo "🌐 4. API Gatewayを作成中..."

API_NAME="henngao-analysis-api"
API_ID=$(aws apigatewayv2 get-apis --region $AWS_REGION 2>/dev/null | jq -r ".Items[] | select(.Name==\"$API_NAME\") | .ApiId" || echo "")

if [ -z "$API_ID" ]; then
    # HTTP APIを作成 (CORS設定付き)
    API_ID=$(aws apigatewayv2 create-api \
        --name $API_NAME \
        --protocol-type HTTP \
        --cors-configuration AllowOrigins="*",AllowHeaders="*",AllowMethods="*" \
        --region $AWS_REGION \
        --query 'ApiId' \
        --output text)
    
    echo "   ✅ API Gatewayを作成しました: $API_ID"
else
    echo "   ✅ API Gatewayは既に存在します: $API_ID"
    # 既存のAPIのCORS設定を更新
    aws apigatewayv2 update-api \
        --api-id $API_ID \
        --cors-configuration AllowOrigins="*",AllowHeaders="*",AllowMethods="*" \
        --region $AWS_REGION > /dev/null
    echo "   ✅ API GatewayのCORS設定を更新しました ('*')"
fi

# 5. Lambda Proxy (API Gateway -> Lambda -> Step Functions)
echo ""
echo "🔗 5. Lambda Proxyを設定中..."

LAMBDA_ROLE_NAME="henngao-trigger-lambda-role"
LAMBDA_ROLE_ARN=$(aws iam get-role --role-name $LAMBDA_ROLE_NAME --query 'Role.Arn' --output text 2>/dev/null || echo "")

if [ -z "$LAMBDA_ROLE_ARN" ]; then
    echo "   📋 Lambda用IAMロールを作成中..."
    cat > lambda-trust-policy.json <<EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Service": "lambda.amazonaws.com" },
      "Action": "sts:AssumeRole"
    }
  ]
}
EOF
    LAMBDA_ROLE_ARN=$(aws iam create-role --role-name $LAMBDA_ROLE_NAME --assume-role-policy-document file://lambda-trust-policy.json --query 'Role.Arn' --output text)
    aws iam attach-role-policy --role-name $LAMBDA_ROLE_NAME --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
    
    # SFN実行権限
    cat > lambda-sfn-policy.json <<EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "states:StartExecution",
      "Resource": "$STATE_MACHINE_ARN"
    }
  ]
}
EOF
    aws iam put-role-policy --role-name $LAMBDA_ROLE_NAME --policy-name StepFunctionsExecutionPolicy --policy-document file://lambda-sfn-policy.json
    rm lambda-trust-policy.json lambda-sfn-policy.json
    echo "   ⏳ ロールの反映を待機中（10秒）..."
    sleep 10
fi

# Lambda関数デプロイ
python3 -c "import zipfile; zf = zipfile.ZipFile('trigger_lambda.zip', 'w'); zf.write('trigger_lambda.py'); zf.close()"
FUNCTION_NAME="henngao-trigger-workflow"

if ! aws lambda get-function --function-name $FUNCTION_NAME >/dev/null 2>&1; then
    echo "   🚀 Lambda関数を作成中..."
    aws lambda create-function \
        --function-name $FUNCTION_NAME \
        --runtime python3.9 \
        --role $LAMBDA_ROLE_ARN \
        --handler trigger_lambda.lambda_handler \
        --zip-file fileb://trigger_lambda.zip \
        --environment "Variables={STATE_MACHINE_ARN=$STATE_MACHINE_ARN}" \
        --region $AWS_REGION > /dev/null
else
    echo "   🔄 Lambda関数を更新中..."
    aws lambda update-function-code --function-name $FUNCTION_NAME --zip-file fileb://trigger_lambda.zip > /dev/null
    echo "   ⏳ 更新完了を待機中..."
    aws lambda wait function-updated --function-name $FUNCTION_NAME
    aws lambda update-function-configuration --function-name $FUNCTION_NAME --environment "Variables={STATE_MACHINE_ARN=$STATE_MACHINE_ARN}" > /dev/null
fi
rm trigger_lambda.zip

# Lambda Invocation ARN
LAMBDA_INVOKE_ARN=$(aws lambda get-function --function-name $FUNCTION_NAME --query 'Configuration.FunctionArn' --output text)

# API Gateway 統合 (Lambda Proxy)
echo "   🔄 API Gateway統合を設定中 (Lambda Proxy)..."
INTEGRATION_ID=$(aws apigatewayv2 get-integrations --api-id $API_ID --region $AWS_REGION --query 'Items[0].IntegrationId' --output text)

# Lambda Invocations Permission for API Gateway
aws lambda add-permission \
    --function-name $FUNCTION_NAME \
    --statement-id "apigateway-invoke-$(date +%s)" \
    --action "lambda:InvokeFunction" \
    --principal "apigateway.amazonaws.com" \
    --source-arn "arn:aws:execute-api:$AWS_REGION:$AWS_ACCOUNT_ID:$API_ID/*/*/analyze" 2>/dev/null || true

if [ ! -z "$INTEGRATION_ID" ] && [ "$INTEGRATION_ID" != "None" ]; then
    echo "   🗑️  既存の統合を削除中 ($INTEGRATION_ID)..."
    aws apigatewayv2 delete-integration --api-id $API_ID --integration-id $INTEGRATION_ID --region $AWS_REGION
fi

echo "   🆕 新しい統合を作成中 (Lambda Proxy)..."
INTEGRATION_ID=$(aws apigatewayv2 create-integration \
    --api-id $API_ID \
    --integration-type AWS_PROXY \
    --integration-uri $LAMBDA_INVOKE_ARN \
    --payload-format-version 2.0 \
    --region $AWS_REGION \
    --query 'IntegrationId' \
    --output text)
echo "   ✅ 統合を作成しました: $INTEGRATION_ID"

# 6. ルートを作成
echo ""
echo "🛣️  6. API Gatewayルートを作成中..."

# 以前のルートがあるか確認 (Route Keyが同じならOK)
ROUTE_ID=$(aws apigatewayv2 get-routes --api-id $API_ID --region $AWS_REGION --query "Items[?RouteKey=='POST /analyze'].RouteId" --output text)

if [ -z "$ROUTE_ID" ]; then
    ROUTE_ID=$(aws apigatewayv2 create-route \
        --api-id $API_ID \
        --route-key "POST /analyze" \
        --target "integrations/$INTEGRATION_ID" \
        --region $AWS_REGION \
        --query 'RouteId' \
        --output text)
    echo "   ✅ ルートを作成しました"
else
     # ルートのターゲットを更新
    aws apigatewayv2 update-route \
        --api-id $API_ID \
        --route-id $ROUTE_ID \
        --target "integrations/$INTEGRATION_ID" \
        --region $AWS_REGION
    echo "   ✅ ルートを更新しました"
fi

# 7. API Endpointを取得
echo ""
echo "🌐 7. API Endpointを取得中..."
API_ENDPOINT=$(aws apigatewayv2 get-api \
    --api-id $API_ID \
    --region $AWS_REGION \
    --query 'ApiEndpoint' \
    --output text)

echo "   ✅ API Endpoint: $API_ENDPOINT/analyze"

# クリーンアップ
rm -f state-machine-deployed.json

echo ""
echo "✅ デプロイ完了！"
echo ""
echo "📝 使用方法:"
echo ""
echo "curl -X POST \"$API_ENDPOINT/analyze\" \\"
echo "  -H \"Content-Type: application/json\" \\"
echo "  -d '{\"room_id\":\"test-room-002\",\"player_uuid\":\"player-kakiuchi-002\",\"body\":\"{\\\"room_id\\\":\\\"test-room-002\\\",\\\"player_uuid\\\":\\\"player-kakiuchi-002\\\"}\"}'"
echo ""
echo "🔗 コンソールURL:"
echo "Step Functions: https://$AWS_REGION.console.aws.amazon.com/states/home?region=$AWS_REGION#/statemachines/view/$STATE_MACHINE_ARN"
echo "API Gateway: https://$AWS_REGION.console.aws.amazon.com/apigateway/main/api-detail?api=$API_ID&region=$AWS_REGION"

