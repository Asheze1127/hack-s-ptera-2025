FROM public.ecr.aws/lambda/python:3.11

# 依存関係をインストール
COPY requirements.txt ${LAMBDA_TASK_ROOT}
RUN pip install --no-cache-dir -r requirements.txt

# Lambda関数をコピー
COPY lambda_function.py ${LAMBDA_TASK_ROOT}

# Lambdaハンドラーを設定
CMD [ "lambda_function.lambda_handler" ]

