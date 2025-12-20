#!/bin/bash

# AWS Lambda Container Image デプロイスクリプト
# LLM判定Lambda関数

set -e

# 設定
AWS_REGION="ap-northeast-1"
FUNCTION_NAME="llm-evaluator"
ECR_REPO_NAME="llm-evaluator-lambda"
AWS_ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)

echo "=== AWS Lambda Container Image デプロイ ==="
echo "AWS Account ID: $AWS_ACCOUNT_ID"
echo "Region: $AWS_REGION"
echo "Function Name: $FUNCTION_NAME"
echo ""

# 1. ECRリポジトリを作成（存在しない場合）
echo "📦 1. ECRリポジトリを確認中..."
if ! aws ecr describe-repositories --repository-names $ECR_REPO_NAME --region $AWS_REGION > /dev/null 2>&1; then
    echo "   ECRリポジトリを作成中..."
    aws ecr create-repository \
        --repository-name $ECR_REPO_NAME \
        --region $AWS_REGION
    echo "   ✅ ECRリポジトリを作成しました"
else
    echo "   ✅ ECRリポジトリは既に存在します"
fi

# 2. ECRにログイン
echo ""
echo "🔐 2. ECRにログイン中..."
aws ecr get-login-password --region $AWS_REGION | docker login --username AWS --password-stdin $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com

# 3. Dockerイメージをビルド
echo ""
echo "🏗️  3. Dockerイメージをビルド中..."
docker build --provenance=false --no-cache --platform linux/amd64 -t $ECR_REPO_NAME:latest .

# 4. Dockerイメージにタグ付け
echo ""
echo "🏷️  4. Dockerイメージにタグ付け中..."
docker tag $ECR_REPO_NAME:latest $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$ECR_REPO_NAME:latest

# 5. ECRにプッシュ
echo ""
echo "📤 5. ECRにプッシュ中..."
docker push $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$ECR_REPO_NAME:latest

# 6. Lambda関数を作成または更新
echo ""
echo "⚡ 6. Lambda関数を設定中..."

# Firebase Credentials読み込み
FIREBASE_CONF_PATH="../config/firebaseconf.json"
if [ -f "$FIREBASE_CONF_PATH" ]; then
    echo "   🔑 Firebase設定を読み込み中..."
    FIREBASE_CREDENTIALS=$(cat "$FIREBASE_CONF_PATH" | jq -c .)
else
    echo "   ⚠️ Firebase設定ファイルが見つかりません: $FIREBASE_CONF_PATH"
    FIREBASE_CREDENTIALS=""
fi

# Lambda実行ロールのARNを取得または作成
ROLE_NAME="llm-evaluator-lambda-role"
ROLE_ARN=$(aws iam get-role --role-name $ROLE_NAME --query 'Role.Arn' --output text 2>/dev/null || echo "")

if [ -z "$ROLE_ARN" ]; then
    echo "   Lambda実行ロールを作成中..."
    cat > trust-policy.json <<EOF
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
    ROLE_ARN=$(aws iam create-role --role-name $ROLE_NAME --assume-role-policy-document file://trust-policy.json --query 'Role.Arn' --output text)
    aws iam attach-role-policy --role-name $ROLE_NAME --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
    rm trust-policy.json
    echo "   ⏳ ロールの反映を待機中（10秒）..."
    sleep 10
fi

# Bedrockアクセス権限
cat > bedrock-policy.json <<EOF
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Effect": "Allow",
            "Action": "bedrock:InvokeModel",
            "Resource": "arn:aws:bedrock:${AWS_REGION}::foundation-model/openai.gpt-oss-120b-1:0"
        }
    ]
}
EOF
aws iam put-role-policy --role-name $ROLE_NAME --policy-name BedrockInvokePolicy --policy-document file://bedrock-policy.json
rm bedrock-policy.json

# Lambda関数を作成または更新
if aws lambda get-function --function-name $FUNCTION_NAME --region $AWS_REGION > /dev/null 2>&1; then
    echo "   Lambda関数を更新中..."
    aws lambda update-function-code \
        --function-name $FUNCTION_NAME \
        --image-uri $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$ECR_REPO_NAME:latest \
        --region $AWS_REGION > /dev/null
    
    echo "   ⏳ 更新待機中..."
    aws lambda wait function-updated --function-name $FUNCTION_NAME

    echo "   環境変数を更新中..."
    aws lambda update-function-configuration \
        --function-name $FUNCTION_NAME \
        --environment "Variables={FIREBASE_CREDENTIALS='$FIREBASE_CREDENTIALS',FIREBASE_STORAGE_BUCKET='nabeatsu-8aa81.firebasestorage.app'}" \
        --region $AWS_REGION > /dev/null
else
    echo "   Lambda関数を作成中..."
    aws lambda create-function \
        --function-name $FUNCTION_NAME \
        --package-type Image \
        --code ImageUri=$AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$ECR_REPO_NAME:latest \
        --role $ROLE_ARN \
        --timeout 60 \
        --memory-size 512 \
        --environment "Variables={FIREBASE_CREDENTIALS='$FIREBASE_CREDENTIALS',FIREBASE_STORAGE_BUCKET='nabeatsu-8aa81.firebasestorage.app'}" \
        --region $AWS_REGION > /dev/null
fi

# API Gateway統合 (既存のGatewayを使用)
echo ""
echo "🔗 7. API Gatewayと統合中..."
API_NAME="henngao-analysis-api"
API_ID=$(aws apigatewayv2 get-apis --region $AWS_REGION | jq -r ".Items[] | select(.Name==\"$API_NAME\") | .ApiId")

if [ -z "$API_ID" ]; then
    echo "❌ エラー: API Gateway ($API_NAME) が見つかりません。先にStep Functionsをデプロイしてください。"
    exit 1
fi

echo "   API ID: $API_ID"
LAMBDA_INVOKE_ARN=$(aws lambda get-function --function-name $FUNCTION_NAME --query 'Configuration.FunctionArn' --output text)

# 権限追加
aws lambda add-permission \
    --function-name $FUNCTION_NAME \
    --statement-id "apigateway-invoke-eval-$(date +%s)" \
    --action "lambda:InvokeFunction" \
    --principal "apigateway.amazonaws.com" \
    --source-arn "arn:aws:execute-api:$AWS_REGION:$AWS_ACCOUNT_ID:$API_ID/*/*/evaluate" 2>/dev/null || true

# 統合
echo "   統合を設定中..."
INTEGRATION_ID=$(aws apigatewayv2 get-integrations --api-id $API_ID --region $AWS_REGION | jq -r ".Items[] | select(.IntegrationUri==\"$LAMBDA_INVOKE_ARN\") | .IntegrationId")

if [ -z "$INTEGRATION_ID" ] || [ "$INTEGRATION_ID" == "null" ]; then
    INTEGRATION_ID=$(aws apigatewayv2 create-integration \
        --api-id $API_ID \
        --integration-type AWS_PROXY \
        --integration-uri $LAMBDA_INVOKE_ARN \
        --payload-format-version 2.0 \
        --region $AWS_REGION \
        --query 'IntegrationId' \
        --output text)
fi

# ルート作成 (POST /evaluate)
ROUTE_ID=$(aws apigatewayv2 get-routes --api-id $API_ID --region $AWS_REGION --query "Items[?RouteKey=='POST /evaluate'].RouteId" --output text)

if [ -z "$ROUTE_ID" ]; then
    aws apigatewayv2 create-route \
        --api-id $API_ID \
        --route-key "POST /evaluate" \
        --target "integrations/$INTEGRATION_ID" \
        --region $AWS_REGION > /dev/null
    echo "   ✅ ルートを作成しました: POST /evaluate"
else
    echo "   ✅ ルートは既に存在します: POST /evaluate"
    # Update target just in case
    aws apigatewayv2 update-route \
        --api-id $API_ID \
        --route-id $ROUTE_ID \
        --target "integrations/$INTEGRATION_ID" \
        --region $AWS_REGION > /dev/null
fi

echo ""
echo "✅ デプロイ完了！"
API_ENDPOINT=$(aws apigatewayv2 get-api --api-id $API_ID --region $AWS_REGION --query 'ApiEndpoint' --output text)
echo "URL: $API_ENDPOINT/evaluate"


