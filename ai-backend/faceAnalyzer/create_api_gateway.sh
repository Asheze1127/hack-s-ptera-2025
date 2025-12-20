#!/bin/bash

# AWS Lambda用API Gateway作成スクリプト
# face-feature-analyzer Lambda関数をHTTP POSTで呼び出せるようにする

set -e

FUNCTION_NAME="face-feature-analyzer"
AWS_REGION="ap-northeast-1"
API_NAME="face-feature-analyzer-api"

echo "=== API Gateway作成 ==="
echo "Function Name: $FUNCTION_NAME"
echo "Region: $AWS_REGION"
echo ""

# 1. API Gatewayを作成
echo "📡 1. API Gatewayを作成中..."
API_ID=$(aws apigatewayv2 create-api \
    --name $API_NAME \
    --protocol-type HTTP \
    --target arn:aws:lambda:$AWS_REGION:$(aws sts get-caller-identity --query Account --output text):function:$FUNCTION_NAME \
    --region $AWS_REGION \
    --query 'ApiId' \
    --output text)

echo "   ✅ API Gateway作成完了: $API_ID"

# 2. Lambda関数に権限を追加（API Gatewayからの呼び出しを許可）
echo ""
echo "🔐 2. Lambda関数に権限を追加中..."
aws lambda add-permission \
    --function-name $FUNCTION_NAME \
    --statement-id apigateway-invoke \
    --action lambda:InvokeFunction \
    --principal apigateway.amazonaws.com \
    --source-arn "arn:aws:execute-api:$AWS_REGION:$(aws sts get-caller-identity --query Account --output text):$API_ID/*" \
    --region $AWS_REGION || echo "   ⚠️  権限は既に存在します"

echo "   ✅ 権限追加完了"

# 3. API Endpointを取得
echo ""
echo "🌐 3. API Endpointを取得中..."
API_ENDPOINT=$(aws apigatewayv2 get-api \
    --api-id $API_ID \
    --region $AWS_REGION \
    --query 'ApiEndpoint' \
    --output text)

echo "   ✅ API Endpoint: $API_ENDPOINT"

echo ""
echo "✅ API Gateway作成完了！"
echo ""
echo "📝 使用方法:"
echo ""
echo "curl -X POST \"$API_ENDPOINT\" \\"
echo "  -H \"Content-Type: application/json\" \\"
echo "  -d '{\"room_id\":\"test-room-002\",\"player_uuid\":\"player-kakiuchi-002\"}'"
echo ""
echo "🔗 API Gateway Console:"
echo "https://$AWS_REGION.console.aws.amazon.com/apigateway/main/api-detail?api=$API_ID&region=$AWS_REGION"

