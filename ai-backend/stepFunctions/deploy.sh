#!/bin/bash

# AWS Step Functions デプロイスクリプト
# 変顔分析パイプライン

set -e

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
    # HTTP APIを作成
    API_ID=$(aws apigatewayv2 create-api \
        --name $API_NAME \
        --protocol-type HTTP \
        --region $AWS_REGION \
        --query 'ApiId' \
        --output text)
    
    echo "   ✅ API Gatewayを作成しました: $API_ID"
else
    echo "   ✅ API Gatewayは既に存在します: $API_ID"
fi

# 5. API Gateway統合（Step Functions）
echo ""
echo "🔗 5. API GatewayとStep Functionsを統合中..."

# IAMロール（API Gateway → Step Functions）
API_ROLE_NAME="henngao-apigateway-stepfunctions-role"
API_ROLE_ARN=$(aws iam get-role --role-name $API_ROLE_NAME --query 'Role.Arn' --output text 2>/dev/null || echo "")

if [ -z "$API_ROLE_ARN" ]; then
    # 信頼ポリシー
    cat > api-trust-policy.json <<EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Service": "apigateway.amazonaws.com"
      },
      "Action": "sts:AssumeRole"
    }
  ]
}
EOF
    
    API_ROLE_ARN=$(aws iam create-role \
        --role-name $API_ROLE_NAME \
        --assume-role-policy-document file://api-trust-policy.json \
        --query 'Role.Arn' \
        --output text)
    
    # Step Functions実行権限を追加
    cat > api-policy.json <<EOF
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
    
    aws iam put-role-policy \
        --role-name $API_ROLE_NAME \
        --policy-name StepFunctionsExecutionPolicy \
        --policy-document file://api-policy.json
    
    rm api-trust-policy.json api-policy.json
    
    echo "   ⏳ ロールの反映を待機中（10秒）..."
    sleep 10
fi

# 統合を作成
INTEGRATION_ID=$(aws apigatewayv2 create-integration \
    --api-id $API_ID \
    --integration-type AWS_PROXY \
    --integration-subtype StepFunctions-StartExecution \
    --credentials-arn $API_ROLE_ARN \
    --request-parameters "StateMachineArn=$STATE_MACHINE_ARN" \
    --payload-format-version 1.0 \
    --region $AWS_REGION \
    --query 'IntegrationId' \
    --output text 2>/dev/null || echo "")

if [ -z "$INTEGRATION_ID" ]; then
    echo "   ⚠️  統合は既に存在する可能性があります"
    INTEGRATION_ID=$(aws apigatewayv2 get-integrations --api-id $API_ID --region $AWS_REGION --query 'Items[0].IntegrationId' --output text)
fi

echo "   ✅ 統合を作成しました: $INTEGRATION_ID"

# 6. ルートを作成
echo ""
echo "🛣️  6. API Gatewayルートを作成中..."

ROUTE_KEY="POST /analyze"
ROUTE_ID=$(aws apigatewayv2 create-route \
    --api-id $API_ID \
    --route-key "$ROUTE_KEY" \
    --target "integrations/$INTEGRATION_ID" \
    --region $AWS_REGION \
    --query 'RouteId' \
    --output text 2>/dev/null || echo "")

if [ -z "$ROUTE_ID" ]; then
    echo "   ⚠️  ルートは既に存在する可能性があります"
else
    echo "   ✅ ルートを作成しました: $ROUTE_ID"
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

