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

# Lambda実行ロールのARNを取得または作成
ROLE_NAME="llm-evaluator-lambda-role"
ROLE_ARN=$(aws iam get-role --role-name $ROLE_NAME --query 'Role.Arn' --output text 2>/dev/null || echo "")

if [ -z "$ROLE_ARN" ]; then
    echo "   Lambda実行ロールを作成中..."
    
    # 信頼ポリシー
    cat > trust-policy.json <<EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Service": "lambda.amazonaws.com"
      },
      "Action": "sts:AssumeRole"
    }
  ]
}
EOF
    
    # ロールを作成
    ROLE_ARN=$(aws iam create-role \
        --role-name $ROLE_NAME \
        --assume-role-policy-document file://trust-policy.json \
        --query 'Role.Arn' \
        --output text)
    
    # 基本実行ポリシーをアタッチ
    aws iam attach-role-policy \
        --role-name $ROLE_NAME \
        --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
    
    rm trust-policy.json
    
    echo "   ⏳ ロールの反映を待機中（10秒）..."
    sleep 10
    
    echo "   ✅ Lambda実行ロールを作成しました"
else
    echo "   ✅ Lambda実行ロールは既に存在します"
fi

# Bedrockアクセス権限を追加 (毎回確実に設定)
echo "   Bedrockアクセス権限を設定中..."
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
aws iam put-role-policy \
    --role-name $ROLE_NAME \
    --policy-name BedrockInvokePolicy \
    --policy-document file://bedrock-policy.json

rm bedrock-policy.json
echo "   ✅ Bedrockアクセス権限を設定しました"

# Lambda関数を作成または更新
if aws lambda get-function --function-name $FUNCTION_NAME --region $AWS_REGION > /dev/null 2>&1; then
    echo "   Lambda関数を更新中..."
    aws lambda update-function-code \
        --function-name $FUNCTION_NAME \
        --image-uri $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$ECR_REPO_NAME:latest \
        --region $AWS_REGION
    
    echo "   ✅ Lambda関数を更新しました"
else
    echo "   Lambda関数を作成中..."
    aws lambda create-function \
        --function-name $FUNCTION_NAME \
        --package-type Image \
        --code ImageUri=$AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/$ECR_REPO_NAME:latest \
        --role $ROLE_ARN \
        --timeout 60 \
        --memory-size 512 \
        --region $AWS_REGION \
        --environment "Variables={FIREBASE_CREDENTIALS='',FIREBASE_STORAGE_BUCKET='nabeatsu-8aa81.firebasestorage.app',KYUTECH_AI_API_URL='https://aisvr221.aikb.kyutech.ac.jp/api/generate',KYUTECH_AI_API_PASSWORD=''}"
    
    echo "   ✅ Lambda関数を作成しました"
fi

echo ""
echo "✅ デプロイ完了！"
echo ""
echo "📝 次のステップ:"
echo "   1. Lambda関数の環境変数を設定"
echo "      aws lambda update-function-configuration \\"
echo "        --function-name $FUNCTION_NAME \\"
echo "        --environment 'Variables={FIREBASE_CREDENTIALS=\"{...}\",FIREBASE_STORAGE_BUCKET=\"nabeatsu-8aa81.firebasestorage.app\",KYUTECH_AI_API_URL=\"https://aisvr221.aikb.kyutech.ac.jp/api/generate\",KYUTECH_AI_API_PASSWORD=\"Your-Pass-Word\"}' \\"
echo "        --region $AWS_REGION"
echo ""
echo "🧪 テスト:"
echo "   aws lambda invoke \\"
echo "     --function-name $FUNCTION_NAME \\"
echo "     --payload '{\"body\":\"{\\\"room_id\\\":\\\"test-room\\\",\\\"player_uuid\\\":\\\"player-001\\\",\\\"turn_id\\\":\\\"turn-001\\\",\\\"count_number\\\":\\\"1-5\\\"}\"}' \\"
echo "     --region $AWS_REGION \\"
echo "     response.json"

